import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getAuthSecret, hashPassword } from "@/lib/auth";
import { enforceRateLimit } from "@/lib/rate-limit";
import type { DbUser } from "@/lib/serializers";

const RESET_COOKIE = "svv_pwd_reset";

interface ResetTokenPayload {
  userId: string;
  code: string;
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
    const body = await request.json();
    const action = body.action === "reset" ? "reset" : "request";

    if (action === "request") {
      if (process.env.ALLOW_DEMO_RESET_CODE !== "true") {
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

      if (!user || user.role !== "CUSTOMER") {
        return NextResponse.json(
          { error: "No customer account found for that email or mobile number" },
          { status: 404 }
        );
      }

      const code = String(crypto.randomInt(100000, 999999));
      const token = encodeResetToken({
        userId: user.id,
        code,
        exp: Math.floor(Date.now() / 1000) + 600,
      });

      const cookieStore = await cookies();
      const hdrs = await headers();
      const isHttps = hdrs.get("x-forwarded-proto") === "https";
      cookieStore.set(RESET_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 600,
        secure: isHttps,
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

    const codeBuf = Buffer.from(code);
    const expectedBuf = Buffer.from(payload.code);
    if (
      codeBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(codeBuf, expectedBuf)
    ) {
      return NextResponse.json(
        { error: "Invalid verification code" },
        { status: 400 }
      );
    }

    await db
      .collection(COLLECTIONS.users)
      .doc(payload.userId)
      .update({ passwordHash: hashPassword(newPassword) });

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
