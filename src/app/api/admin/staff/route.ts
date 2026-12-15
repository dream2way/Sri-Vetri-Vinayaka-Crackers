import crypto from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { isValidDocId } from "@/lib/utils";
import type { DbUser } from "@/lib/serializers";

const ALLOWED_STAFF_ROLES = new Set<NonNullable<DbUser["staffRole"]>>([
  "Owner",
  "Manager",
  "Dispatch Desk",
  "Support Staff",
]);

function serializeStaff(u: DbUser) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone || "",
    staffRole: u.staffRole || "Owner",
    active: u.active !== false,
    joinedDate: u.joinedDate || "",
  };
}

export async function GET() {
  try {
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner", "Manager"]);
    if (!auth.ok) return auth.response;

    const db = getDb();
    const snap = await db
      .collection(COLLECTIONS.users)
      .where("role", "==", "ADMIN")
      .get();

    const staff = snap.docs
      .map((d) => ({ ...(d.data() as Omit<DbUser, "id">), id: d.id }) as DbUser)
      .sort((a, b) => Number(a.createdAtMs || 0) - Number(b.createdAtMs || 0))
      .map(serializeStaff);

    return NextResponse.json({ staff });
  } catch (err) {
    console.error("List staff error:", err);
    return NextResponse.json(
      { error: "Failed to load staff accounts" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const name = String(body.name || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const phone = String(body.phone || "").trim();
    const password = String(body.password || "");
    const staffRole = ALLOWED_STAFF_ROLES.has(body.staffRole)
      ? (body.staffRole as NonNullable<DbUser["staffRole"]>)
      : "Manager";

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "Staff name and valid email address are required." },
        { status: 400 }
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Staff password must be at least 8 characters." },
        { status: 400 }
      );
    }

    const db = getDb();
    const existingSnap = await db
      .collection(COLLECTIONS.users)
      .where("email", "==", email)
      .limit(1)
      .get();
    if (!existingSnap.empty) {
      return NextResponse.json(
        { error: `An account with email "${email}" already exists.` },
        { status: 409 }
      );
    }

    const id = `usr-staff-${crypto.randomUUID().slice(0, 8)}`;
    const created: DbUser = {
      id,
      name,
      email,
      phone,
      city: "Sivakasi",
      passwordHash: hashPassword(password),
      role: "ADMIN",
      staffRole,
      active: true,
      tokenVersion: 0,
      whatsappConsent: true,
      offerAlerts: false,
      joinedDate: new Date().toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      }),
      createdAtMs: Date.now(),
      addresses: [],
      savedLists: [],
    };

    await db.collection(COLLECTIONS.users).doc(id).create(created);
    await logAdminActivity({
      title: `Added staff account "${name}" (${staffRole})`,
      by: session.name,
      dotColor: "bg-[#15803D]",
    });

    return NextResponse.json({ member: serializeStaff(created) });
  } catch (err) {
    console.error("Create staff error:", err);
    return NextResponse.json(
      { error: "Failed to create staff account" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }
    const id = String(body.id || "").trim();
    if (!id || !isValidDocId(id)) {
      return NextResponse.json({ error: "Valid staff ID is required" }, { status: 400 });
    }

    const db = getDb();
    const ref = db.collection(COLLECTIONS.users).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Staff account not found" }, { status: 404 });
    }
    const existing = snap.data() as DbUser;
    if (existing.role !== "ADMIN") {
      return NextResponse.json({ error: "Not a staff account" }, { status: 400 });
    }

    const isCurrentlyActiveOwner =
      (existing.staffRole || "Owner") === "Owner" && existing.active !== false;
    const willDemoteOrDisableOwner =
      isCurrentlyActiveOwner &&
      ((body.staffRole !== undefined && body.staffRole !== "Owner") ||
        body.active === false);

    if (willDemoteOrDisableOwner) {
      const ownersSnap = await db
        .collection(COLLECTIONS.users)
        .where("role", "==", "ADMIN")
        .get();
      const otherActiveOwners = ownersSnap.docs.filter((d) => {
        if (d.id === id) return false;
        const u = d.data() as DbUser;
        return (u.staffRole || "Owner") === "Owner" && u.active !== false;
      });
      if (otherActiveOwners.length === 0) {
        return NextResponse.json(
          { error: "Cannot demote or disable the last active Owner account." },
          { status: 409 }
        );
      }
    }

    const patch: Record<string, unknown> = {};
    if (body.staffRole !== undefined) {
      if (!ALLOWED_STAFF_ROLES.has(body.staffRole)) {
        return NextResponse.json({ error: "Invalid staff role" }, { status: 400 });
      }
      patch.staffRole = body.staffRole;
    }
    if (body.active !== undefined) {
      const nextActive = Boolean(body.active);
      if (!nextActive && id === session.userId) {
        return NextResponse.json(
          { error: "You cannot deactivate your own active admin session." },
          { status: 400 }
        );
      }
      patch.active = nextActive;
      if (!nextActive) {
        patch.tokenVersion = FieldValue.increment(1);
      }
    }
    if (body.newPassword !== undefined && String(body.newPassword) !== "") {
      const pwd = String(body.newPassword);
      if (pwd.length < 8) {
        return NextResponse.json(
          { error: "Staff password must be at least 8 characters." },
          { status: 400 }
        );
      }
      patch.passwordHash = hashPassword(pwd);
      patch.tokenVersion = FieldValue.increment(1);
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json({ error: "No updates provided" }, { status: 400 });
    }

    await ref.update(patch);
    const updated = (await ref.get()).data() as DbUser;
    await logAdminActivity({
      title: `Updated staff permissions for "${updated.name}"`,
      by: session.name,
      dotColor: "bg-[#D97706]",
    });

    return NextResponse.json({ member: serializeStaff(updated) });
  } catch (err) {
    console.error("Update staff error:", err);
    return NextResponse.json(
      { error: "Failed to update staff account" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { searchParams } = new URL(request.url);
    const id = (searchParams.get("id") || "").trim();
    if (!id || !isValidDocId(id)) {
      return NextResponse.json({ error: "Valid staff ID is required" }, { status: 400 });
    }
    if (id === session.userId) {
      return NextResponse.json(
        { error: "You cannot delete your own active admin account." },
        { status: 400 }
      );
    }

    const db = getDb();
    const ref = db.collection(COLLECTIONS.users).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Staff account not found" }, { status: 404 });
    }
    const existing = snap.data() as DbUser;
    if (existing.role !== "ADMIN") {
      return NextResponse.json({ error: "Not a staff account" }, { status: 400 });
    }

    if ((existing.staffRole || "Owner") === "Owner" && existing.active !== false) {
      const ownersSnap = await db
        .collection(COLLECTIONS.users)
        .where("role", "==", "ADMIN")
        .get();
      const otherActiveOwners = ownersSnap.docs.filter((d) => {
        if (d.id === id) return false;
        const u = d.data() as DbUser;
        return (u.staffRole || "Owner") === "Owner" && u.active !== false;
      });
      if (otherActiveOwners.length === 0) {
        return NextResponse.json(
          { error: "Cannot delete the last active Owner account." },
          { status: 409 }
        );
      }
    }

    await ref.delete();
    await logAdminActivity({
      title: `Removed staff account "${existing.name}"`,
      by: session.name,
      dotColor: "bg-[#991B1B]",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete staff error:", err);
    return NextResponse.json(
      { error: "Failed to remove staff account" },
      { status: 500 }
    );
  }
}
