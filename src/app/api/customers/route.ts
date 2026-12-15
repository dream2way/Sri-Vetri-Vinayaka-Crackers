import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { hashPassword, requireAdmin } from "@/lib/auth";
import { isValidDocId, normalizeIndianPhone } from "@/lib/utils";
import type { DbUser } from "@/lib/serializers";

export async function PATCH(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner", "Manager", "Support Staff"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const customerId = String(body.id || "").trim();
    if (!customerId || !isValidDocId(customerId)) {
      return NextResponse.json({ error: "Valid customer ID is required" }, { status: 400 });
    }

    const db = getDb();
    const userRef = db.collection(COLLECTIONS.users).doc(customerId);
    const snap = await userRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const existing = snap.data() as DbUser;
    if (existing.role !== "CUSTOMER") {
      return NextResponse.json(
        { error: "Only customer accounts can be modified here" },
        { status: 400 }
      );
    }

    const patch: Record<string, unknown> = {};

    if (body.name !== undefined) {
      const nextName = String(body.name).trim();
      if (!nextName) {
        return NextResponse.json({ error: "Customer name cannot be empty." }, { status: 400 });
      }
      patch.name = nextName;
    }

    if (body.city !== undefined) {
      patch.city = String(body.city).trim() || "Sivakasi";
    }

    if (body.whatsappConsent !== undefined) {
      patch.whatsappConsent = Boolean(body.whatsappConsent);
    }

    if (body.active !== undefined) {
      const nextActive = Boolean(body.active);
      patch.active = nextActive;
      if (!nextActive) {
        patch.tokenVersion = FieldValue.increment(1);
      }
    }

    if (body.phone !== undefined) {
      const nextPhone = String(body.phone).trim();
      const normalized = normalizeIndianPhone(nextPhone);
      if (nextPhone && normalized.length !== 10) {
        return NextResponse.json(
          { error: "Please enter a valid 10-digit mobile number." },
          { status: 400 }
        );
      }
      if (normalized.length === 10) {
        const dup = await db
          .collection(COLLECTIONS.users)
          .where("phoneNormalized", "==", normalized)
          .get();
        if (dup.docs.some((d) => d.id !== customerId)) {
          return NextResponse.json(
            { error: "This mobile number is already linked to another account." },
            { status: 409 }
          );
        }
      }
      patch.phone = nextPhone;
      patch.phoneNormalized = normalized;
    }

    let passwordReset = false;
    if (body.newPassword !== undefined && String(body.newPassword) !== "") {
      const newPassword = String(body.newPassword);
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "New customer password must be at least 6 characters." },
          { status: 400 }
        );
      }
      patch.passwordHash = hashPassword(newPassword);
      patch.tokenVersion = FieldValue.increment(1);
      patch.resetChallenge = null;
      passwordReset = true;
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json(
        { error: "No valid customer fields provided" },
        { status: 400 }
      );
    }

    await userRef.update(patch);
    const updatedSnap = await userRef.get();
    const updated = updatedSnap.data() as DbUser;

    await logAdminActivity({
      title: passwordReset
        ? `Reset password for customer ${updated.name}`
        : body.active !== undefined
          ? `${updated.active === false ? "Suspended" : "Reactivated"} customer ${updated.name}`
          : `Updated customer ${updated.name}`,
      by: session.name,
      dotColor: "bg-[#D97706]",
    });

    return NextResponse.json({
      customer: {
        id: updated.id,
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        city: updated.city,
        whatsappConsent: updated.whatsappConsent,
        active: updated.active !== false,
        joinedDate: updated.joinedDate,
      },
    });
  } catch (err) {
    console.error("Admin update customer error:", err);
    return NextResponse.json(
      { error: "Failed to update customer" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner", "Manager"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { searchParams } = new URL(request.url);
    const customerId = (searchParams.get("id") || "").trim();
    if (!customerId || !isValidDocId(customerId)) {
      return NextResponse.json({ error: "Valid customer ID is required" }, { status: 400 });
    }

    const db = getDb();
    const ref = db.collection(COLLECTIONS.users).doc(customerId);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }
    const existing = snap.data() as DbUser;
    if (existing.role !== "CUSTOMER") {
      return NextResponse.json(
        { error: "Only customer accounts can be deleted here" },
        { status: 400 }
      );
    }

    await ref.delete();
    await logAdminActivity({
      title: `Removed customer account "${existing.name}"`,
      by: session.name,
      dotColor: "bg-[#991B1B]",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Admin delete customer error:", err);
    return NextResponse.json(
      { error: "Failed to delete customer" },
      { status: 500 }
    );
  }
}
