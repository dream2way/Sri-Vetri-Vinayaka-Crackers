import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { serializeOrder } from "@/lib/serializers";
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
    const body = await request.json();

    const orderId = String(body.orderId || "");
    const razorpayOrderId = String(body.razorpay_order_id || "");
    let razorpayPaymentId = String(body.razorpay_payment_id || "");
    let razorpaySignature = String(body.razorpay_signature || "");

    const existing = await prisma.order.findUnique({ where: { id: orderId } });
    if (!existing || existing.razorpayOrderId !== razorpayOrderId) {
      return NextResponse.json({ error: "Matching gateway order not found" }, { status: 404 });
    }

    const cfg = getRazorpayConfig();

    // Only in DEMO mode (when live/test Razorpay keys aren't set), allow demo modal approval
    if (body.simulateDemoSuccess && !cfg.configured) {
      razorpayPaymentId = `pay_demo_${crypto.randomBytes(6).toString("hex")}`;
      razorpaySignature = computeRazorpaySignature(razorpayOrderId, razorpayPaymentId);
    }

    const valid = verifyRazorpaySignature({
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
    });

    if (!valid) {
      await prisma.order.update({
        where: { id: orderId },
        data: { paymentStatus: "Failed" },
      });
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
      couponCode: body.couponCode ? String(body.couponCode) : null,
      activityBy: cfg.configured ? "Razorpay Checkout" : "Demo Gateway Checkout",
    });

    await grantOrderAccessCookie(confirmed.id);

    return NextResponse.json({
      verified: true,
      order: serializeOrder(confirmed),
    });
  } catch (err) {
    console.error("Payment verification error:", err);
    return NextResponse.json({ error: "Payment verification failed" }, { status: 500 });
  }
}
