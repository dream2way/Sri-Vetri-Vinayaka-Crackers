import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser, canAccessOrder, requireAdmin } from "@/lib/auth";
import { serializeOrder, type DbOrder } from "@/lib/serializers";
import {
  ALLOWED_ORDER_STATUSES,
  ALLOWED_PAYMENT_STATUSES,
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

    if (body.migrate === true && Array.isArray(body.orders)) {
      const incoming = body.orders.slice(0, 100);
      if (incoming.length === 0) {
        return NextResponse.json({ error: "Provide at least one order record to migrate." }, { status: 400 });
      }
      const db = getDb();
      let importedCount = 0;
      let skippedCount = 0;
      const importedIds: string[] = [];

      for (const raw of incoming) {
        if (!raw || typeof raw !== "object") {
          skippedCount += 1;
          continue;
        }
        const r = raw as Record<string, unknown>;
        const rawId = String(r.id || "").trim();
        const orderId =
          rawId && isValidDocId(rawId)
            ? rawId
            : `SVV-MIG-${new Date().getFullYear()}-${crypto.randomInt(100000, 999999)}`;
        const customerName = String(r.customerName || "").trim();
        const customerPhone = String(r.customerPhone || "").trim();
        if (!customerName || !customerPhone) {
          skippedCount += 1;
          continue;
        }
        const existingSnap = await db.collection(COLLECTIONS.orders).doc(orderId).get();
        if (existingSnap.exists) {
          skippedCount += 1;
          continue;
        }
        const total = Math.max(0, Number(r.total || 0));
        const subtotal = Math.max(0, Number(r.subtotal ?? total));
        const gst = Math.max(0, Number(r.gst ?? 0));
        const shipping = Math.max(0, Number(r.shipping ?? 0));
        const discount = Math.max(0, Number(r.discount ?? 0));
        const statusCandidate = String(r.status || "Delivered") as OrderRecord["status"];
        const status = ALLOWED_ORDER_STATUSES.has(statusCandidate) ? statusCandidate : "Delivered";
        const payStatusCandidate = String(r.paymentStatus || "Paid") as OrderRecord["paymentStatus"];
        const paymentStatus = ALLOWED_PAYMENT_STATUSES.has(payStatusCandidate)
          ? payStatusCandidate
          : "Paid";
        const paidAmount =
          paymentStatus === "Paid"
            ? total
            : paymentStatus === "Partial"
              ? Math.max(1, Math.min(total - 1, Number(r.paidAmount || 0)))
              : 0;
        const rawItems = Array.isArray(r.items) ? r.items : [];
        const items =
          rawItems.length > 0
            ? rawItems.map((it: unknown) => {
                const item = (it && typeof it === "object" ? it : {}) as Record<string, unknown>;
                return {
                  sku: String(item.sku || "MIGRATED").trim(),
                  name: String(item.name || "Fireworks Assortment").trim(),
                  category: String(item.category || "Migrated Order").trim(),
                  qty: Math.max(1, Math.floor(Number(item.qty || 1))),
                  unitPrice: Math.max(0, Number(item.unitPrice ?? total)),
                };
              })
            : [
                {
                  sku: "MIGRATED",
                  name: String(r.itemsSummary || "Historical Order Items").trim(),
                  category: "Migrated Order",
                  qty: 1,
                  unitPrice: total,
                },
              ];
        const parsedMs = r.date ? Date.parse(String(r.date)) : NaN;
        const createdAtMs = Number.isFinite(parsedMs) ? parsedMs : Date.now();
        const doc: DbOrder = {
          id: orderId,
          date:
            String(r.date || "").trim() ||
            new Date(createdAtMs).toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            }),
          userId: null,
          customerName,
          customerEmail: String(r.customerEmail || "").trim(),
          customerPhone,
          city: String(r.city || "Sivakasi").trim(),
          address: String(r.address || "Migrated Order").trim(),
          pincode: String(r.pincode || "626123").trim(),
          paymentMethod: (["UPI", "Card", "Net Banking", "Cash on Delivery"].includes(
            String(r.paymentMethod)
          )
            ? String(r.paymentMethod)
            : "Cash on Delivery") as OrderRecord["paymentMethod"],
          paymentStatus,
          paidAmount,
          status,
          stockDeducted: false,
          gatewayMode: `MIGRATED (${session.name})`,
          subtotal,
          discount,
          gst,
          shipping,
          total,
          items,
          createdAtMs,
        };
        await db.collection(COLLECTIONS.orders).doc(orderId).set(doc);
        importedIds.push(orderId);
        importedCount += 1;
      }

      if (importedCount > 0) {
        await logAdminActivity({
          title: `Migrated ${importedCount} historical order(s)`,
          by: session.name,
          dotColor: "bg-[#15803D]",
        });
      }

      return NextResponse.json({ ok: true, importedCount, skippedCount, importedIds });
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
      allowInternal: true,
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
    const paymentStatus: "Paid" | "Partial" | "COD Pending" =
      body.paymentStatus === "Paid"
        ? "Paid"
        : body.paymentStatus === "Partial"
          ? "Partial"
          : "COD Pending";

    let paidAmount = 0;
    if (paymentStatus === "Paid") {
      paidAmount = pricing.total;
    } else if (paymentStatus === "Partial") {
      const candidate = Number(body.paidAmount);
      if (!Number.isFinite(candidate) || candidate <= 0 || candidate >= pricing.total) {
        return NextResponse.json(
          {
            error: `Partial payment amount must be between ₹1 and less than total (${pricing.total}).`,
          },
          { status: 400 }
        );
      }
      paidAmount = Math.round(candidate);
    }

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
      paidAmount,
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
