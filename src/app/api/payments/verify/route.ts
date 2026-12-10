import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { serializeOrder, type DbOrder } from "@/lib/serializers";
import {
  computeRazorpaySignature,
  getRazorpayConfig,
  verifyRazorpaySignature,
} from "@/lib/razorpay";
import { confirmOrderAndDeductStock } from "@/lib/order-service";
import { grantOrderAccessCookie } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const db = getDb();
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const orderId = String(body.orderId || "").trim();
    const razorpayOrderId = String(body.razorpay_order_id || "").trim();
    let razorpayPaymentId = String(body.razorpay_payment_id || "");
    let razorpaySignature = String(body.razorpay_signature || "");

    if (!orderId || !razorpayOrderId) {
      return NextResponse.json(
        { error: "Order ID and Razorpay order ID are required" },
        { status: 400 }
      );
    }

    const orderRef = db.collection(COLLECTIONS.orders).doc(orderId);
    const snap = await orderRef.get();
    const existing = snap.exists ? (snap.data() as DbOrder) : null;

    if (!existing || existing.razorpayOrderId !== razorpayOrderId) {
      return NextResponse.json(
        { error: "Matching gateway order not found" },
        { status: 404 }
      );
    }

    const cfg = getRazorpayConfig();

    if (body.simulateDemoSuccess) {
      if (cfg.configured || !cfg.demoAllowed) {
        return NextResponse.json(
          { error: "Demo payment verification is disabled in production." },
          { status: 400 }
        );
      }
      razorpayPaymentId = `pay_demo_${crypto.randomBytes(6).toString("hex")}`;
      razorpaySignature = computeRazorpaySignature(
        razorpayOrderId,
        razorpayPaymentId
      );
    }

    const valid = verifyRazorpaySignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    if (!valid) {
      if (existing.status === "Pending" && existing.paymentStatus !== "Paid") {
        await orderRef.update({ paymentStatus: "Failed" });
      }
      return NextResponse.json(
        { error: "Invalid Razorpay payment signature" },
        { status: 400 }
      );
    }

    const confirmed = await confirmOrderAndDeductStock({
      orderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
      paymentStatus: "Paid",
      couponCode: existing.couponCode ?? null,
      activityBy: cfg.configured
        ? "Razorpay Checkout"
        : "Demo Gateway Checkout",
    });

    await grantOrderAccessCookie(confirmed.id);

    return NextResponse.json({
      verified: true,
      order: serializeOrder(confirmed),
    });
  } catch (err) {
    console.error("Payment verification error:", err);
    return NextResponse.json(
      { error: "Payment verification failed" },
      { status: 500 }
    );
  }
}
