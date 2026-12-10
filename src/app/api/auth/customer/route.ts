import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { enforceRateLimit } from "@/lib/rate-limit";
import { normalizeIndianPhone } from "@/lib/utils";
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
    const limited = await enforceRateLimit(request, "auth:customer", {
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    await ensureDatabaseSeeded();
    const db = getDb();
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }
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
      const phoneNormalized = normalizeIndianPhone(rawPhone);
      if (isPhone && phoneNormalized.length < 10) {
        return NextResponse.json(
          { error: "Please enter a valid 10-digit mobile number" },
          { status: 400 }
        );
      }
      if (!isPhone && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) {
        return NextResponse.json(
          { error: "Please enter a valid email address or mobile number" },
          { status: 400 }
        );
      }
      const email = isPhone
        ? `${phoneNormalized}@customer.svv.in`
        : identifier.toLowerCase();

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
        tokenVersion: 0,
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

      const conflict = await db.runTransaction(async (tx) => {
        const emailSnap = await tx.get(
          db.collection(COLLECTIONS.users).where("email", "==", email).limit(1)
        );
        if (!emailSnap.empty) {
          return "An account with this email or mobile already exists";
        }
        if (phoneNormalized.length >= 10) {
          const phoneSnap = await tx.get(
            db
              .collection(COLLECTIONS.users)
              .where("phoneNormalized", "==", phoneNormalized)
              .limit(1)
          );
          if (!phoneSnap.empty) {
            return "An account with this mobile number already exists";
          }
        }
        tx.create(db.collection(COLLECTIONS.users).doc(id), created);
        return null;
      });

      if (conflict) {
        return NextResponse.json({ error: conflict }, { status: 409 });
      }

      await setSessionCookie({
        userId: created.id,
        email: created.email,
        name: created.name,
        role: "CUSTOMER",
        tokenVersion: 0,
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
      const norm = normalizeIndianPhone(identifier);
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

    const passwordOk = verifyPassword(
      password,
      user?.passwordHash || DUMMY_PASSWORD_HASH
    );

    if (!user || user.role !== "CUSTOMER" || !passwordOk) {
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
      tokenVersion: user.tokenVersion ?? 0,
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
  const session = await getSessionUser();
  if (session?.userId) {
    await revokeUserSessions(session.userId);
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
