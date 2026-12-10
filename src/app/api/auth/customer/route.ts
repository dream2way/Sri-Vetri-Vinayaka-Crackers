import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  hashPassword,
  verifyPassword,
  setSessionCookie,
  clearSessionCookie,
} from "@/lib/auth";
import type { DbUser } from "@/lib/serializers";

function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export async function POST(request: Request) {
  try {
    const limited = await enforceRateLimit(request, "auth:customer", {
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    await ensureDatabaseSeeded();
    const db = getDb();
    const body = await request.json();
    const mode = body.mode === "register" ? "register" : "signin";
    const identifier = String(body.identifier || body.email || "").trim();
    const password = String(body.password || "");

    if (!identifier || !password) {
      return NextResponse.json(
        { error: "Email/mobile and password are required" },
        { status: 400 }
      );
    }

    if (mode === "register") {
      if (password.length < 6) {
        return NextResponse.json(
          { error: "Password must be at least 6 characters" },
          { status: 400 }
        );
      }

      const name = String(body.name || "").trim();
      const city = String(body.city || "Sivakasi").trim();
      const isPhone = /^\+?\d[\d\s-]{6,}$/.test(identifier);
      const rawPhone = isPhone ? identifier : String(body.phone || "").trim();
      const phoneNormalized = normalizePhone(rawPhone);
      const email = isPhone
        ? `${phoneNormalized || identifier.replace(/\D/g, "")}@customer.svv.in`
        : identifier.toLowerCase();

      const existingSnap = await db
        .collection(COLLECTIONS.users)
        .where("email", "==", email)
        .limit(1)
        .get();
      if (!existingSnap.empty) {
        return NextResponse.json(
          { error: "An account with this email or mobile already exists" },
          { status: 409 }
        );
      }

      if (phoneNormalized.length >= 10) {
        const phoneDup = await db
          .collection(COLLECTIONS.users)
          .where("phoneNormalized", "==", phoneNormalized)
          .limit(1)
          .get();
        if (!phoneDup.empty) {
          return NextResponse.json(
            { error: "An account with this mobile number already exists" },
            { status: 409 }
          );
        }
      }

      const id = `CUS-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
      const created: DbUser & { phoneNormalized?: string } = {
        id,
        name: name || "Festive Customer",
        email,
        phone: rawPhone,
        phoneNormalized,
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
        createdAtMs: Date.now(),
        addresses: [],
        savedLists: [],
      };

      await db.collection(COLLECTIONS.users).doc(id).set(created);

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

    // Sign in by email, exact phone, or normalized mobile digits
    const byEmail = await db
      .collection(COLLECTIONS.users)
      .where("email", "==", identifier.toLowerCase())
      .limit(1)
      .get();

    let user: DbUser | null = byEmail.empty
      ? null
      : (byEmail.docs[0].data() as DbUser);

    if (!user) {
      const byPhone = await db
        .collection(COLLECTIONS.users)
        .where("phone", "==", identifier)
        .limit(1)
        .get();
      if (!byPhone.empty) {
        user = byPhone.docs[0].data() as DbUser;
      }
    }

    if (!user) {
      const norm = normalizePhone(identifier);
      if (norm.length >= 10) {
        const byNorm = await db
          .collection(COLLECTIONS.users)
          .where("phoneNormalized", "==", norm)
          .limit(1)
          .get();
        if (!byNorm.empty) {
          user = byNorm.docs[0].data() as DbUser;
        }
      }
    }

    if (
      !user ||
      user.role !== "CUSTOMER" ||
      !verifyPassword(password, user.passwordHash)
    ) {
      return NextResponse.json(
        { error: "Invalid email/mobile or password" },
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
    return NextResponse.json(
      { error: "Authentication failed" },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
