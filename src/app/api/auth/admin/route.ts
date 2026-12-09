import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { verifyPassword, setSessionCookie, clearSessionCookie } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    const admin = await prisma.user.findUnique({ where: { email } });
    if (!admin || admin.role !== "ADMIN" || !verifyPassword(password, admin.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid staff credentials. Demo: admin@srivetrivinayakacrackers.in / SvvAdmin@2026" },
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
    return NextResponse.json({ error: "Admin sign-in failed" }, { status: 500 });
  }
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
