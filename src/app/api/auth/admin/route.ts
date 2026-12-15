import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  DUMMY_PASSWORD_HASH,
  getSessionUser,
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
  revokeUserSessions,
} from "@/lib/auth";
import type { DbUser } from "@/lib/serializers";

export async function POST(request: Request) {
  try {
    const limited = await enforceRateLimit(request, "auth:admin", {
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    await ensureDatabaseSeeded();
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const snap = await db
      .collection(COLLECTIONS.users)
      .where("email", "==", email)
      .limit(1)
      .get();

    const admin = snap.empty ? null : (snap.docs[0].data() as DbUser);
    const passwordOk = verifyPassword(
      password,
      admin?.passwordHash || DUMMY_PASSWORD_HASH
    );

    if (!admin || admin.role !== "ADMIN" || !passwordOk) {
      return NextResponse.json(
        { error: "Invalid staff credentials" },
        { status: 401 }
      );
    }
    if (admin.active === false) {
      return NextResponse.json(
        { error: "This staff account has been deactivated." },
        { status: 403 }
      );
    }

    const staffRole = admin.staffRole || "Owner";
    await setSessionCookie({
      userId: admin.id,
      email: admin.email,
      name: admin.name,
      role: "ADMIN",
      staffRole,
      tokenVersion: admin.tokenVersion ?? 0,
    });

    return NextResponse.json({
      user: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        staffRole,
      },
    });
  } catch (err) {
    console.error("Admin auth error:", err);
    return NextResponse.json(
      { error: "Admin sign-in failed" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Admin authorization required" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }
    const currentPassword = String(body.currentPassword || "");
    const newPassword = String(body.newPassword || "");

    if (!currentPassword || newPassword.length < 8) {
      return NextResponse.json(
        {
          error:
            "Current password and a new password of at least 8 characters are required.",
        },
        { status: 400 }
      );
    }

    const db = getDb();
    const userRef = db.collection(COLLECTIONS.users).doc(session.userId);
    const snap = await userRef.get();
    const admin = snap.exists ? (snap.data() as DbUser) : null;

    if (
      !admin ||
      admin.role !== "ADMIN" ||
      !verifyPassword(currentPassword, admin.passwordHash)
    ) {
      return NextResponse.json(
        { error: "Current password is incorrect." },
        { status: 401 }
      );
    }

    const nextTokenVersion = (admin.tokenVersion ?? 0) + 1;
    await userRef.update({
      passwordHash: hashPassword(newPassword),
      tokenVersion: nextTokenVersion,
    });
    await setSessionCookie({
      userId: admin.id,
      email: admin.email,
      name: admin.name,
      role: "ADMIN",
      staffRole: admin.staffRole || "Owner",
      tokenVersion: nextTokenVersion,
    });
    await logAdminActivity({
      title: "Updated admin console sign-in password",
      by: admin.name,
      dotColor: "bg-[#C8430A]",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Change admin password error:", err);
    return NextResponse.json(
      { error: "Failed to update admin password" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const session = await getSessionUser();
  if (session?.userId && session.role === "ADMIN") {
    await revokeUserSessions(session.userId);
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
