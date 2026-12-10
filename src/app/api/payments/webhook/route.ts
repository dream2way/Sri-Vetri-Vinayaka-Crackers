import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import {
  getRazorpayConfig,
  verifyRazorpayWebhookSignature,
} from "@/lib/razorpay";
import { confirmOrderAndDeductStock } from "@/lib/order-service";

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const cfg = getRazorpayConfig();
    if (!cfg.configured && !cfg.demoAllowed) {
      return NextResponse.json(
        { error: "Webhook processing disabled until Razorpay is configured" },
        { status: 503 }
      );
    }
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature");

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return NextResponse.json(
        { error: "Invalid webhook signature" },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody) as {
      event?: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            status?: string;
            notes?: { couponCode?: string };
          };
        };
      };
    };

    const payment = payload.payload?.payment?.entity;
    const rzpOrderId = payment?.order_id;
    const rzpPaymentId = payment?.id;

    if (!rzpOrderId) {
      return NextResponse.json({ received: true, ignored: true });
    }

    const db = getDb();
    const snap = await db
      .collection(COLLECTIONS.orders)
      .where("razorpayOrderId", "==", rzpOrderId)
      .limit(1)
      .get();

    if (snap.empty) {
      return NextResponse.json({ received: true, unknownOrder: true });
    }

    const orderDoc = snap.docs[0];
    const orderData = orderDoc.data();

    if (
      payload.event === "payment.captured" ||
      payload.event === "order.paid"
    ) {
      try {
        await confirmOrderAndDeductStock({
          orderId: orderDoc.id,
          paymentId: rzpPaymentId,
          signature: orderData?.razorpaySignature ?? undefined,
          paymentStatus: "Paid",
          couponCode: orderData?.couponCode ?? payment?.notes?.couponCode ?? null,
          activityBy: "Razorpay Webhook",
        });
      } catch (txErr) {
        const msg = txErr instanceof Error ? txErr.message : "Stock conflict";
        if (msg.startsWith("Insufficient stock") || msg.includes("no longer exists")) {
          await orderDoc.ref.update({
            paymentStatus: "Paid",
            razorpayPaymentId: rzpPaymentId ?? orderData?.razorpayPaymentId ?? null,
          });
          await logAdminActivity({
            title: `Webhook: Payment captured for ${orderDoc.id} with stock conflict (${msg})`,
            by: "Razorpay Webhook",
            dotColor: "bg-[#991B1B]",
          });
          return NextResponse.json({ received: true, stockConflict: true });
        }
        throw txErr;
      }
    } else if (
      payload.event === "payment.failed" &&
      orderData?.status === "Pending" &&
      orderData?.paymentStatus !== "Paid"
    ) {
      await orderDoc.ref.update({ paymentStatus: "Failed" });
    }

    return NextResponse.json({ received: true, event: payload.event });
  } catch (err) {
    console.error("Webhook error:", err);
    return NextResponse.json(
      { error: "Webhook processing failed" },
      { status: 500 }
    );
  }
}
