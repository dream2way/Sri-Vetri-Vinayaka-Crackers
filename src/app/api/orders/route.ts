import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser, canAccessOrder, requireAdmin } from "@/lib/auth";
import { serializeOrder, type DbOrder } from "@/lib/serializers";
import {
  createCodOrderWithStock,
  priceOrderItemsFromDb,
} from "@/lib/order-service";
import { isValidDocId } from "@/lib/utils";
import type { OrderRecord } from "@/data/store";

export async function GET(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const db = getDb();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id")?.trim();

    if (id) {
      if (!isValidDocId(id)) {
        return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
      }
      const snap = await db.collection(COLLECTIONS.orders).doc(id).get();
      if (!snap.exists) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }
      const order = { id: snap.id, ...(snap.data() as Partial<DbOrder>) } as DbOrder;
      if (!(await canAccessOrder({ id: order.id, userId: order.userId ?? null }))) {
        return NextResponse.json(
          { error: "Authorization required to view this order" },
          { status: 403 }
        );
      }
      return NextResponse.json({ order: serializeOrder(order) });
    }

    const session = await getSessionUser();
    if (!session) return NextResponse.json({ orders: [] });

    const snap =
      session.role === "ADMIN"
        ? await db.collection(COLLECTIONS.orders).get()
        : await db
            .collection(COLLECTIONS.orders)
            .where("userId", "==", session.userId)
            .get();

    const orders = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Partial<DbOrder>) }))
      .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0))
      .map((o) => serializeOrder(o));

    return NextResponse.json({ orders });
  } catch (err) {
    console.error("List orders error:", err);
    return NextResponse.json(
      { error: "Failed to load orders" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner", "Manager", "Dispatch Desk"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    const customerName = String(body.customerName || "").trim();
    const customerPhone = String(body.customerPhone || "").trim();
    const lineRequests = Array.isArray(body.items) ? body.items : [];
    if (!customerName || !customerPhone || lineRequests.length === 0) {
      return NextResponse.json(
        { error: "Customer name, phone, and at least one product are required." },
        { status: 400 }
      );
    }

    const isPickup = body.deliveryMode === "pickup";
    const pincodeStr = isPickup ? "626123" : String(body.pincode || "626123").trim();
    const pricing = await priceOrderItemsFromDb(lineRequests, body.couponCode, {
      deliveryMode: isPickup ? "pickup" : "delivery",
      pincode: pincodeStr,
    });

    const ALLOWED_METHODS = new Set<OrderRecord["paymentMethod"]>([
      "UPI",
      "Card",
      "Net Banking",
      "Cash on Delivery",
    ]);
    const paymentMethod = ALLOWED_METHODS.has(body.paymentMethod)
      ? (body.paymentMethod as OrderRecord["paymentMethod"])
      : "Cash on Delivery";
    const paymentStatus: "Paid" | "COD Pending" =
      body.paymentStatus === "Paid" ? "Paid" : "COD Pending";

    const orderId = `SVV-ORD-${new Date().getFullYear()}-${crypto.randomInt(100000, 999999)}`;
    const dateStr = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const created: DbOrder = {
      id: orderId,
      date: dateStr,
      userId: null,
      customerName,
      customerEmail: String(body.customerEmail || "").trim(),
      customerPhone,
      city: isPickup
        ? "Sivakasi (Showroom Pickup)"
        : String(body.city || "Sivakasi").trim(),
      address: isPickup
        ? String(body.address || "Sivakasi Showroom Pickup").trim()
        : String(body.address || "").trim() || "Showroom Dispatch",
      pincode: pincodeStr,
      paymentMethod,
      paymentStatus,
      status: "Confirmed",
      stockDeducted: false,
      gatewayMode: `ADMIN (${session.name})`,
      couponCode: pricing.validCouponCode,
      subtotal: pricing.subtotal,
      discount: pricing.discount,
      gst: pricing.gst,
      shipping: pricing.shipping,
      total: pricing.total,
      items: pricing.orderItemsData,
      createdAtMs: Date.now(),
    };

    const confirmed = await createCodOrderWithStock(created, paymentStatus);
    return NextResponse.json({ order: serializeOrder(confirmed) });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to create manual order";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
