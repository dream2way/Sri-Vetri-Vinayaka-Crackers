import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
} from "@/lib/auth";
import type { DbUser } from "@/lib/serializers";

export async function POST(request: Request) {
  try {
    const limited = enforceRateLimit(request, "auth:admin", {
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

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
