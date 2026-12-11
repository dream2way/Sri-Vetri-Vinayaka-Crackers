import crypto from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getAuthSecret, hashPassword } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import { normalizeIndianPhone } from "@/lib/utils";
import type { DbUser } from "@/lib/serializers";

const RESET_COOKIE = "svv_pwd_reset";

interface ResetTokenPayload {
  userId: string;
  nonce: string;
  exp: number;
}

function signPayload(b64: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(b64)
    .digest("base64url");
}

function encodeResetToken(payload: ResetTokenPayload): string {
  const b64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${b64}.${signPayload(b64)}`;
}

function decodeResetToken(token: string | undefined): ResetTokenPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  const expected = signPayload(b64);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(b64, "base64url").toString("utf8")
    ) as ResetTokenPayload;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  try {
    const limited = await enforceRateLimit(request, "auth:forgot-password", {
      limit: 5,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    await ensureDatabaseSeeded();
    const db = getDb();
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }
    const action = body.action === "reset" ? "reset" : "request";

    if (action === "request") {
      if (
        process.env.ALLOW_DEMO_RESET_CODE !== "true" ||
        process.env.NODE_ENV === "production"
      ) {
        return NextResponse.json(
          {
            error:
              "Automated password reset OTP delivery is not enabled yet. Please contact showroom support to reset your password.",
          },
          { status: 503 }
        );
      }

      const identifier = String(body.identifier || "").trim();
      if (!identifier) {
        return NextResponse.json(
          { error: "Email or mobile number is required" },
          { status: 400 }
        );
      }

      const findCustomer = (
        docs: FirebaseFirestore.QueryDocumentSnapshot<FirebaseFirestore.DocumentData>[]
      ): DbUser | null => {
        for (const d of docs) {
          const candidate = d.data() as DbUser;
          if (candidate.role === "CUSTOMER") return candidate;
        }
        return null;
      };

      const byEmail = await db
        .collection(COLLECTIONS.users)
        .where("email", "==", identifier.toLowerCase())
        .get();
      let user: DbUser | null = findCustomer(byEmail.docs);

      if (!user) {
        const byPhone = await db
          .collection(COLLECTIONS.users)
          .where("phone", "==", identifier)
          .get();
        user = findCustomer(byPhone.docs);
      }

      if (!user) {
        const norm = normalizeIndianPhone(identifier);
        if (norm.length >= 10) {
          const byNorm = await db
            .collection(COLLECTIONS.users)
            .where("phoneNormalized", "==", norm)
            .get();
          user = findCustomer(byNorm.docs);
        }
      }

      if (!user || user.role !== "CUSTOMER") {
        return NextResponse.json(
          { error: "No customer account found for that email or mobile number" },
          { status: 404 }
        );
      }

      const code = String(crypto.randomInt(100000, 999999));
      const nonce = crypto.randomBytes(12).toString("hex");
      const exp = Math.floor(Date.now() / 1000) + 600;
      await db
        .collection(COLLECTIONS.users)
        .doc(user.id)
        .update({
          resetChallenge: {
            codeHash: crypto.createHash("sha256").update(code).digest("hex"),
            nonce,
            attempts: 0,
            exp,
          },
        });

      const token = encodeResetToken({
        userId: user.id,
        nonce,
        exp,
      });

      const cookieStore = await cookies();
      const hdrs = await headers();
      const proto = (hdrs.get("x-forwarded-proto") || "")
        .split(",")[0]
        ?.trim()
        .toLowerCase();
      cookieStore.set(RESET_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 600,
        secure: proto === "https",
      });

      return NextResponse.json({
        ok: true,
        demoCode: code,
      });
    }

    const code = String(body.code || "").trim();
    const newPassword = String(body.newPassword || "");
    if (!code || newPassword.length < 6) {
      return NextResponse.json(
        {
          error:
            "Verification code and a password of at least 6 characters are required",
        },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    const payload = decodeResetToken(cookieStore.get(RESET_COOKIE)?.value);
    if (!payload) {
      return NextResponse.json(
        { error: "Reset session expired. Please request a new code." },
        { status: 400 }
      );
    }

    const userRef = db.collection(COLLECTIONS.users).doc(payload.userId);
    const resetResult = await db.runTransaction(async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists) return { ok: false, error: "Invalid reset session." };
      const data = snap.data() as DbUser & {
        resetChallenge?: {
          codeHash?: string;
          nonce?: string;
          attempts?: number;
          exp?: number;
        } | null;
      };
      const ch = data.resetChallenge;
      if (
        !ch ||
        ch.nonce !== payload.nonce ||
        !ch.exp ||
        ch.exp < Math.floor(Date.now() / 1000) ||
        (ch.attempts ?? 0) >= 5
      ) {
        return {
          ok: false,
          error: "Verification code expired or too many attempts. Please request a new code.",
        };
      }

      const providedHash = crypto.createHash("sha256").update(code).digest("hex");
      const a = Buffer.from(providedHash);
      const b = Buffer.from(String(ch.codeHash || ""));
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        const nextAttempts = (ch.attempts ?? 0) + 1;
        tx.update(userRef, {
          resetChallenge:
            nextAttempts >= 5 ? null : { ...ch, attempts: nextAttempts },
        });
        return { ok: false, error: "Invalid verification code" };
      }

      tx.update(userRef, {
        passwordHash: hashPassword(newPassword),
        resetChallenge: null,
        tokenVersion: FieldValue.increment(1),
      });
      return { ok: true };
    });

    if (!resetResult.ok) {
      return NextResponse.json(
        { error: resetResult.error || "Invalid verification code" },
        { status: 400 }
      );
    }

    cookieStore.delete(RESET_COOKIE);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json(
      { error: "Failed to process password reset" },
      { status: 500 }
    );
  }
}
