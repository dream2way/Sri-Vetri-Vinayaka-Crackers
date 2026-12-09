import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { hashPassword, verifyPassword, setSessionCookie, clearSessionCookie } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const body = await request.json();
    const mode = body.mode === "register" ? "register" : "signin";
    const identifier = String(body.identifier || body.email || "").trim();
    const password = String(body.password || "");

    if (!identifier || !password) {
      return NextResponse.json({ error: "Email/mobile and password are required" }, { status: 400 });
    }

    if (mode === "register") {
      const name = String(body.name || "").trim();
      const city = String(body.city || "Sivakasi").trim();
      const isPhone = /^\+?\d[\d\s-]{6,}$/.test(identifier);
      const email = isPhone
        ? `${identifier.replace(/\D/g, "")}@customer.svv.in`
        : identifier.toLowerCase();
      const phone = isPhone ? identifier : String(body.phone || "+91 98765 43210").trim();

      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
      }

      const created = await prisma.user.create({
        data: {
          name: name || "Festive Customer",
          email,
          phone,
          city,
          passwordHash: hashPassword(password),
          role: "CUSTOMER",
          whatsappConsent: true,
          offerAlerts: true,
          joinedDate: new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
        },
      });

      await setSessionCookie({
        userId: created.id,
        email: created.email,
        name: created.name,
        role: "CUSTOMER",
      });

      return NextResponse.json({
        user: {
          id: created.id,
          name: created.name,
          email: created.email,
          phone: created.phone,
          city: created.city,
          whatsappConsent: created.whatsappConsent,
          offerAlerts: created.offerAlerts,
        },
      });
    }

    // Sign in by email or phone
    const user = await prisma.user.findFirst({
      where: {
        role: "CUSTOMER",
        OR: [{ email: identifier.toLowerCase() }, { phone: identifier }],
      },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid credentials. Demo password: Festive@2026" },
        { status: 401 }
      );
    }

    await setSessionCookie({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: "CUSTOMER",
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        city: user.city,
        whatsappConsent: user.whatsappConsent,
        offerAlerts: user.offerAlerts,
      },
    });
  } catch (err) {
    console.error("Customer auth error:", err);
    return NextResponse.json({ error: "Authentication failed" }, { status: 500 });
  }
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
