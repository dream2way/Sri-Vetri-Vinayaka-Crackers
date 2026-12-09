import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser, grantOrderAccessCookie } from "@/lib/auth";
import { serializeOrder } from "@/lib/serializers";
import { createRazorpayOrder, getRazorpayConfig } from "@/lib/razorpay";
import { priceOrderItemsFromDb, confirmOrderAndDeductStock } from "@/lib/order-service";

export async function GET() {
  const cfg = getRazorpayConfig();
  return NextResponse.json({
    configured: cfg.configured,
    mode: cfg.mode,
    keyId: cfg.configured ? cfg.keyId : null,
  });
}

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const session = await getSessionUser();
    const body = await request.json();

    const lineRequests = Array.isArray(body.items) ? body.items : [];
    if (lineRequests.length === 0) {
      return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
    }

    const pricing = await priceOrderItemsFromDb(lineRequests, body.couponCode, {
      deliveryMode: body.deliveryMode,
      pincode: body.pincode,
    });

    const isPickup = body.deliveryMode === "pickup";
    const isCod = body.paymentMethod === "Cash on Delivery";
    const orderId = `SVV-ORD-2026-${Math.floor(1050 + Math.random() * 8900)}`;
    const dateStr = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const cfg = getRazorpayConfig();
    const gwOrder = isCod
      ? null
      : await createRazorpayOrder({
          amountPaise: pricing.total * 100,
          receipt: orderId,
          notes: {
            customerName: String(body.customerName || "Festive Buyer"),
            customerEmail: String(body.customerEmail || "guest@example.com"),
            couponCode: pricing.validCouponCode || "",
          },
        });

    const created = await prisma.order.create({
      data: {
        id: orderId,
        date: dateStr,
        userId: session?.role === "CUSTOMER" ? session.userId : null,
        customerName: String(body.customerName || "Festive Buyer"),
        customerEmail: String(body.customerEmail || "guest@example.com"),
        customerPhone: String(body.customerPhone || "+91 98765 43210"),
        city: isPickup ? "Sivakasi (Showroom Pickup)" : String(body.city || "Madurai"),
        address: String(body.address || "42 Festival Bazaar Road, Sivakasi"),
        pincode: isPickup ? "626123" : String(body.pincode || "625001"),
        paymentMethod: String(body.paymentMethod || "UPI"),
        paymentStatus: isCod ? "COD Pending" : "Awaiting Gateway",
        status: "Pending",
        razorpayOrderId: gwOrder?.id ?? null,
        gatewayMode: isCod ? "COD" : gwOrder?.mode ?? cfg.mode,
        subtotal: pricing.subtotal,
        discount: pricing.discount,
        gst: pricing.gst,
        shipping: pricing.shipping,
        total: pricing.total,
        items: { create: pricing.orderItemsData },
      },
      include: { items: true },
    });

    await grantOrderAccessCookie(created.id);

    if (isCod) {
      const confirmed = await confirmOrderAndDeductStock({
        orderId: created.id,
        paymentStatus: "COD Pending",
        couponCode: pricing.validCouponCode,
        activityBy: "COD Checkout",
      });
      return NextResponse.json({
        cod: true,
        order: serializeOrder(confirmed),
      });
    }

    return NextResponse.json({
      cod: false,
      gatewayMode: gwOrder?.mode ?? cfg.mode,
      keyId: cfg.keyId,
      razorpayOrderId: gwOrder?.id,
      amountPaise: gwOrder?.amount,
      currency: "INR",
      couponCode: pricing.validCouponCode,
      order: serializeOrder(created),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to initialize payment";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
