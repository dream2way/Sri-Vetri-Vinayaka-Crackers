import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/firebase-admin";

interface Bucket {
  count: number;
  resetAt: number;
}

const globalForRateLimit = globalThis as unknown as {
  rateLimitStore?: Map<string, Bucket>;
};

const memoryStore =
  globalForRateLimit.rateLimitStore ?? new Map<string, Bucket>();
if (!globalForRateLimit.rateLimitStore) {
  globalForRateLimit.rateLimitStore = memoryStore;
}

export function getClientIp(request: Request): string {
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const rightmost = parts[parts.length - 1];
    if (rightmost) return rightmost;
  }
  return "unknown";
}

function checkMemoryRateLimit(
  key: string,
  options: { limit: number; windowMs: number }
): number | null {
  const now = Date.now();
  if (memoryStore.size > 2000) {
    for (const [k, v] of memoryStore.entries()) {
      if (v.resetAt <= now) memoryStore.delete(k);
    }
  }
  const existing = memoryStore.get(key);
  if (!existing || existing.resetAt <= now) {
    memoryStore.set(key, { count: 1, resetAt: now + options.windowMs });
    return null;
  }
  if (existing.count >= options.limit) {
    return Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  }
  existing.count += 1;
  return null;
}

export async function enforceRateLimit(
  request: Request,
  bucketKey: string,
  options: { limit: number; windowMs: number }
): Promise<NextResponse | null> {
  const now = Date.now();
  const ip = getClientIp(request);
  const rawKey = `${bucketKey}:${ip}`;
  const docId = crypto.createHash("sha256").update(rawKey).digest("hex");

  let retryAfterSec: number | null = null;
  try {
    const db = getDb();
    const ref = db.collection("rate_limits").doc(docId);
    retryAfterSec = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.exists
        ? (snap.data() as { count?: number; resetAt?: number })
        : null;
      if (!data || !data.resetAt || data.resetAt <= now) {
        tx.set(ref, { count: 1, resetAt: now + options.windowMs });
        return null;
      }
      const currentCount = Number(data.count || 0);
      if (currentCount >= options.limit) {
        return Math.max(1, Math.ceil((data.resetAt - now) / 1000));
      }
      tx.update(ref, { count: currentCount + 1 });
      return null;
    });
  } catch {
    retryAfterSec = checkMemoryRateLimit(rawKey, options);
  }

  if (retryAfterSec !== null) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSec) },
      }
    );
  }
  return null;
}
