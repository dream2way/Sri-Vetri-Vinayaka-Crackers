import crypto from "node:crypto";
import { FieldValue } from "firebase-admin/firestore";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import type { DbUser } from "@/lib/serializers";

export const DUMMY_PASSWORD_HASH =
  "00000000000000000000000000000000:00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";

function isHttpsRequest(hdrs: Headers): boolean {
  const proto = (hdrs.get("x-forwarded-proto") || "")
    .split(",")[0]
    ?.trim()
    .toLowerCase();
  if (proto === "https") return true;
  const host = hdrs.get("host") || "";
  const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
  return process.env.NODE_ENV === "production" && !isLocal;
}

const COOKIE_NAME = "svv_session";
const LEGACY_INSECURE_SECRET = "svv-crackers-sivakasi-2026-hmac-secret-key";

export function getAuthSecret(): string {
  const secret = (process.env.AUTH_SECRET || "").trim();
  if (secret && secret !== LEGACY_INSECURE_SECRET) {
    return secret;
  }
  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    throw new Error(
      "AUTH_SECRET environment variable must be set to a strong unique secret in production."
    );
  }
  return secret || LEGACY_INSECURE_SECRET;
}

export type StaffRole = "Owner" | "Manager" | "Dispatch Desk" | "Support Staff";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: "CUSTOMER" | "ADMIN";
  staffRole?: StaffRole;
  tokenVersion?: number;
  exp: number;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function sign(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getAuthSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(
  user: Omit<SessionPayload, "exp">,
  ttlSeconds = 60 * 60 * 24 * 7
): string {
  const payload: SessionPayload = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const b64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${b64}.${sign(b64)}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [b64, sig] = parts;
  const expectedSig = sign(b64);
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(b64, "base64url").toString("utf8")) as SessionPayload;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(COOKIE_NAME)?.value;
  const parsed = verifySessionToken(raw);
  if (!parsed) return null;
  try {
    const snap = await getDb()
      .collection(COLLECTIONS.users)
      .doc(parsed.userId)
      .get();
    if (!snap.exists) return null;
    const user = snap.data() as DbUser;
    if (user.active === false) return null;
    if (user.role !== parsed.role) return null;
    if ((user.tokenVersion ?? 0) !== (parsed.tokenVersion ?? 0)) return null;
    return {
      ...parsed,
      staffRole: user.staffRole ?? parsed.staffRole,
    };
  } catch {
    return null;
  }
}

export async function requireAdmin(
  allowedStaffRoles?: readonly StaffRole[]
): Promise<
  | { ok: true; session: SessionPayload & { staffRole: StaffRole } }
  | { ok: false; response: NextResponse }
> {
  const session = await getSessionUser();
  if (!session || session.role !== "ADMIN") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Admin authorization required" },
        { status: 403 }
      ),
    };
  }
  const staffRole: StaffRole = session.staffRole || "Owner";
  if (allowedStaffRoles && !allowedStaffRoles.includes(staffRole)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: `Permission denied (${staffRole}). Requires ${allowedStaffRoles.join(" or ")} role.`,
        },
        { status: 403 }
      ),
    };
  }
  return { ok: true, session: { ...session, staffRole } };
}

export async function revokeUserSessions(userId: string) {
  try {
    await getDb()
      .collection(COLLECTIONS.users)
      .doc(userId)
      .update({ tokenVersion: FieldValue.increment(1) });
  } catch {
    // Ignore if user doc no longer exists
  }
}

export async function setSessionCookie(
  user: Omit<SessionPayload, "exp">,
  options?: { rememberMe?: boolean }
) {
  const rememberMe = options?.rememberMe !== false;
  const ttlSeconds = rememberMe ? 60 * 60 * 24 * 7 : 60 * 60 * 24;
  const token = createSessionToken(user, ttlSeconds);
  const cookieStore = await cookies();
  const hdrs = await headers();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    ...(rememberMe ? { maxAge: 60 * 60 * 24 * 7 } : {}),
    secure: isHttpsRequest(hdrs),
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  cookieStore.delete(ORDER_ACCESS_COOKIE);
}

const ORDER_ACCESS_COOKIE = "svv_order_access";

export async function grantOrderAccessCookie(orderId: string) {
  const cookieStore = await cookies();
  const hdrs = await headers();
  const isHttps = isHttpsRequest(hdrs);
  let existingIds: string[] = [];
  const raw = cookieStore.get(ORDER_ACCESS_COOKIE)?.value;
  if (raw) {
    const parts = raw.split(".");
    if (parts.length === 2) {
      const [b64, sig] = parts;
      const expected = sign(b64);
      if (sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
        try {
          const parsed = JSON.parse(Buffer.from(b64, "base64url").toString("utf8")) as { ids?: string[]; exp?: number };
          if (parsed.exp && parsed.exp >= Math.floor(Date.now() / 1000) && Array.isArray(parsed.ids)) {
            existingIds = parsed.ids;
          }
        } catch {
          existingIds = [];
        }
      }
    }
  }
  const nextIds = Array.from(new Set([orderId, ...existingIds])).slice(0, 10);
  const payload = { ids: nextIds, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 };
  const b64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  cookieStore.set(ORDER_ACCESS_COOKIE, `${b64}.${sign(b64)}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
    secure: isHttps,
  });
}

export async function hasOrderAccessCookie(orderId: string): Promise<boolean> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(ORDER_ACCESS_COOKIE)?.value;
  if (!raw) return false;
  const parts = raw.split(".");
  if (parts.length !== 2) return false;
  const [b64, sig] = parts;
  const expected = sign(b64);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(b64, "base64url").toString("utf8")) as { ids?: string[]; exp?: number };
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return false;
    return Array.isArray(parsed.ids) && parsed.ids.includes(orderId);
  } catch {
    return false;
  }
}

export async function canAccessOrder(order: { id: string; userId: string | null }): Promise<boolean> {
  const session = await getSessionUser();
  if (session?.role === "ADMIN") return true;
  if (session?.role === "CUSTOMER" && order.userId === session.userId) return true;
  return hasOrderAccessCookie(order.id);
}
