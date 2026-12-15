import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser, grantOrderAccessCookie } from "@/lib/auth";
import { serializeOrder, type DbOrder } from "@/lib/serializers";
import { createRazorpayOrder, getRazorpayConfig } from "@/lib/razorpay";
import {
  priceOrderItemsFromDb,
  createCodOrderWithStock,
} from "@/lib/order-service";
import { checkPincodeServiceability } from "@/lib/utils";
import { enforceRateLimit } from "@/lib/rate-limit";
import type { OrderRecord } from "@/data/store";

export async function GET() {
  const cfg = getRazorpayConfig();
  return NextResponse.json({
    configured: cfg.configured,
    demoAllowed: cfg.demoAllowed,
    mode: cfg.mode,
    keyId: cfg.configured ? cfg.keyId : null,
  });
}

export async function POST(request: Request) {
  try {
    const limited = await enforceRateLimit(request, "payments:create", {
      limit: 20,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    await ensureDatabaseSeeded();
    const db = getDb();
    const session = await getSessionUser();
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const ALLOWED_PAYMENT_METHODS = new Set<OrderRecord["paymentMethod"]>([
      "UPI",
      "Card",
      "Net Banking",
      "Cash on Delivery",
    ]);
    const paymentMethod = ALLOWED_PAYMENT_METHODS.has(body.paymentMethod)
      ? (body.paymentMethod as OrderRecord["paymentMethod"])
      : "UPI";

    const lineRequests = Array.isArray(body.items) ? body.items : [];
    if (lineRequests.length === 0) {
      return NextResponse.json({ error: "Cart is empty" }, { status: 400 });
    }

    const customerName = String(body.customerName || "").trim();
    const customerPhone = String(body.customerPhone || "").trim();
    if (!customerName || !customerPhone) {
      return NextResponse.json(
        { error: "Customer name and mobile number are required" },
        { status: 400 }
      );
    }

    const pricing = await priceOrderItemsFromDb(lineRequests, body.couponCode, {
      deliveryMode: body.deliveryMode,
      pincode: body.pincode,
    });

    const isPickup = body.deliveryMode === "pickup";
    const isCod = paymentMethod === "Cash on Delivery";
    const deliveryAddress = String(body.address || "").trim();
    const pincodeStr = isPickup ? "626123" : String(body.pincode || "").trim();
    if (!isPickup) {
      if (!deliveryAddress) {
        return NextResponse.json(
          { error: "Delivery address is required for parcel dispatch." },
          { status: 400 }
        );
      }
      const pinCheck = checkPincodeServiceability(pincodeStr);
      if (!pinCheck.valid || !pinCheck.serviceable) {
        return NextResponse.json(
          {
            error:
              "Parcel delivery is only available for Tamil Nadu & South India pincodes. Please select Showroom Pickup or submit a Bulk Enquiry.",
          },
          { status: 400 }
        );
      }
      if (pricing.subtotal < pricing.minParcelOrder) {
        return NextResponse.json(
          {
            error: `Minimum ₹${pricing.minParcelOrder} order value is required for parcel dispatch (or select Showroom Pickup).`,
          },
          { status: 400 }
        );
      }
    }

    const cfg = getRazorpayConfig();
    if (!isCod && !cfg.configured && !cfg.demoAllowed) {
      return NextResponse.json(
        {
          error:
            "Online payment is being activated. Please choose Cash on Delivery / Pay on Pickup or submit a Bulk Enquiry.",
        },
        { status: 400 }
      );
    }

    const orderId = `SVV-ORD-${new Date().getFullYear()}-${crypto.randomInt(100000, 999999)}`;
    const dateStr = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const amountPaise = Math.round(pricing.total * 100);
    const isZeroTotal = amountPaise < 100;

    const gwOrder =
      isCod || isZeroTotal
        ? null
        : await createRazorpayOrder({
            amountPaise,
            receipt: orderId,
            notes: {
              customerName,
              customerEmail: String(body.customerEmail || ""),
              couponCode: pricing.validCouponCode || "",
            },
          });

    const created: DbOrder = {
      id: orderId,
      date: dateStr,
      userId: session?.role === "CUSTOMER" ? session.userId : null,
      customerName,
      customerEmail: String(body.customerEmail || "").trim(),
      customerPhone,
      city: isPickup
        ? "Sivakasi (Showroom Pickup)"
        : String(body.city || "Madurai").trim(),
      address: isPickup
        ? deliveryAddress || "Sivakasi Showroom Pickup"
        : deliveryAddress,
      pincode: pincodeStr,
      deliverySlot:
        typeof body.slot === "string" && body.slot.trim()
          ? body.slot.trim().slice(0, 120)
          : undefined,
      paymentMethod,
      paymentStatus: isZeroTotal
        ? "Paid"
        : isCod
          ? "COD Pending"
          : "Awaiting Gateway",
      status: "Pending",
      stockDeducted: false,
      razorpayOrderId: gwOrder?.id ?? undefined,
      gatewayMode: isCod ? "COD" : isZeroTotal ? "COUPON" : gwOrder?.mode ?? cfg.mode,
      couponCode: pricing.validCouponCode,
      subtotal: pricing.subtotal,
      discount: pricing.discount,
      gst: pricing.gst,
      shipping: pricing.shipping,
      total: pricing.total,
      items: pricing.orderItemsData,
      createdAtMs: Date.now(),
    };

    if (isCod || isZeroTotal) {
      const confirmed = await createCodOrderWithStock(
        created,
        isZeroTotal ? "Paid" : "COD Pending"
      );
      await grantOrderAccessCookie(confirmed.id);
      return NextResponse.json({
        cod: true,
        order: serializeOrder(confirmed),
      });
    }

    await db.collection(COLLECTIONS.orders).doc(orderId).create(created);
    await grantOrderAccessCookie(created.id);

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
    const message =
      err instanceof Error ? err.message : "Failed to initialize payment";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
