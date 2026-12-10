import crypto from "node:crypto";
import { getAuthSecret } from "@/lib/auth";

export function getRazorpayConfig() {
  const keyId = (process.env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  const configured = Boolean(keyId && keySecret);
  const demoAllowed =
    !configured &&
    (process.env.NODE_ENV !== "production" ||
      process.env.ALLOW_DEMO_PAYMENTS === "true");
  const demoFallbackSecret = configured ? "" : getAuthSecret();
  const webhookSecret = (
    process.env.RAZORPAY_WEBHOOK_SECRET ||
    keySecret ||
    demoFallbackSecret
  ).trim();

  const mode = configured
    ? keyId.startsWith("rzp_live_")
      ? "RAZORPAY_LIVE"
      : "RAZORPAY_TEST"
    : "DEMO";

  return {
    configured,
    demoAllowed,
    mode,
    keyId: configured ? keyId : "rzp_demo_svv_2026",
    keySecret: configured ? keySecret : demoFallbackSecret,
    webhookSecret,
  };
}

export async function createRazorpayOrder(params: {
  amountPaise: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{ id: string; amount: number; currency: string; mode: string }> {
  const cfg = getRazorpayConfig();

  if (!cfg.configured) {
    return {
      id: `order_demo_${crypto.randomBytes(6).toString("hex")}`,
      amount: params.amountPaise,
      currency: "INR",
      mode: "DEMO",
    };
  }

  const authHeader = Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString("base64");
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Basic ${authHeader}`,
    },
    body: JSON.stringify({
      amount: params.amountPaise,
      currency: "INR",
      receipt: params.receipt,
      notes: params.notes ?? {},
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Razorpay order creation failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { id: string; amount: number; currency: string };
  return {
    id: data.id,
    amount: data.amount,
    currency: data.currency,
    mode: cfg.mode,
  };
}

export function computeRazorpaySignature(
  razorpayOrderId: string,
  razorpayPaymentId: string
): string {
  const cfg = getRazorpayConfig();
  return crypto
    .createHmac("sha256", cfg.keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest("hex");
}

export function verifyRazorpaySignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  const expected = computeRazorpaySignature(
    params.razorpayOrderId,
    params.razorpayPaymentId
  );
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(params.razorpaySignature || "", "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyRazorpayWebhookSignature(
  rawBody: string,
  receivedSignature: string | null
): boolean {
  if (!receivedSignature) return false;
  const cfg = getRazorpayConfig();
  const expected = crypto
    .createHmac("sha256", cfg.webhookSecret)
    .update(rawBody)
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(receivedSignature, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
