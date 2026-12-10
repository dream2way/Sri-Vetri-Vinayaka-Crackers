import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  getSessionUser,
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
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
    const body = await request.json();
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

    if (
      !admin ||
      admin.role !== "ADMIN" ||
      !verifyPassword(password, admin.passwordHash)
    ) {
      return NextResponse.json(
        { error: "Invalid staff credentials" },
        { status: 401 }
      );
    }

    await setSessionCookie({
      userId: admin.id,
      email: admin.email,
      name: admin.name,
      role: "ADMIN",
    });

    return NextResponse.json({
      user: {
        id: admin.id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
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
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Admin authorization required" },
        { status: 403 }
      );
    }

    const body = await request.json();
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

    await userRef.update({ passwordHash: hashPassword(newPassword) });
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
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
