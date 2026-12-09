import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { hashPassword } from "@/lib/auth";

const RESET_COOKIE = "svv_pwd_reset";
const SECRET =
  process.env.AUTH_SECRET || "svv-crackers-sivakasi-2026-hmac-secret-key";

interface ResetTokenPayload {
  userId: string;
  code: string;
  exp: number;
}

function signPayload(b64: string): string {
  return crypto.createHmac("sha256", SECRET).update(b64).digest("base64url");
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
    await ensureDatabaseSeeded();
    const body = await request.json();
    const action = body.action === "reset" ? "reset" : "request";

    if (action === "request") {
      const identifier = String(body.identifier || "").trim();
      if (!identifier) {
        return NextResponse.json(
          { error: "Email or mobile number is required" },
          { status: 400 }
        );
      }

      const user = await prisma.user.findFirst({
        where: {
          role: "CUSTOMER",
          OR: [{ email: identifier.toLowerCase() }, { phone: identifier }],
        },
      });

      if (!user) {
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
      cookieStore.set(RESET_COOKIE, token, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 600,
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
        { error: "Verification code and a password of at least 6 characters are required" },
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
      return NextResponse.json({ error: "Invalid verification code" }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: payload.userId },
      data: { passwordHash: hashPassword(newPassword) },
    });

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
