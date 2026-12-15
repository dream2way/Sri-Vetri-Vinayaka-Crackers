import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { canAccessOrder, requireAdmin } from "@/lib/auth";
import { serializeOrder, type DbOrder } from "@/lib/serializers";
import {
  ALLOWED_ORDER_STATUSES,
  ALLOWED_PAYMENT_STATUSES,
  updateOrderStatusWithInventory,
} from "@/lib/order-service";
import { isValidDocId } from "@/lib/utils";
import type { OrderRecord } from "@/data/store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseSeeded();
    const { id } = await params;
    if (!isValidDocId(id)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }
    const db = getDb();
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
  } catch (err) {
    console.error("Get order error:", err);
    return NextResponse.json(
      { error: "Failed to load order" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner", "Manager", "Dispatch Desk"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id } = await params;
    if (!isValidDocId(id)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }
    const nextStatus = String(body.status || "") as OrderRecord["status"];
    if (!ALLOWED_ORDER_STATUSES.has(nextStatus)) {
      return NextResponse.json(
        { error: "Invalid order status value" },
        { status: 400 }
      );
    }
    let nextPaymentStatus: OrderRecord["paymentStatus"] | undefined;
    if (body.paymentStatus !== undefined) {
      const candidate = String(body.paymentStatus) as OrderRecord["paymentStatus"];
      if (!ALLOWED_PAYMENT_STATUSES.has(candidate)) {
        return NextResponse.json(
          { error: "Invalid payment status value" },
          { status: 400 }
        );
      }
      nextPaymentStatus = candidate;
    }

    const updated = await updateOrderStatusWithInventory({
      orderId: id,
      status: nextStatus,
      paymentStatus: nextPaymentStatus,
      paidAmount:
        body.paidAmount !== undefined && body.paidAmount !== null
          ? Number(body.paidAmount)
          : undefined,
      trackingNumber:
        body.trackingNumber !== undefined
          ? body.trackingNumber === null
            ? ""
            : String(body.trackingNumber)
          : undefined,
      cancellationReason:
        body.cancellationReason !== undefined
          ? body.cancellationReason === null
            ? ""
            : String(body.cancellationReason).trim()
          : undefined,
      customerDetails:
        body.customerDetails && typeof body.customerDetails === "object"
          ? {
              customerName:
                body.customerDetails.customerName !== undefined
                  ? String(body.customerDetails.customerName)
                  : undefined,
              customerPhone:
                body.customerDetails.customerPhone !== undefined
                  ? String(body.customerDetails.customerPhone)
                  : undefined,
              customerEmail:
                body.customerDetails.customerEmail !== undefined
                  ? String(body.customerDetails.customerEmail)
                  : undefined,
              city:
                body.customerDetails.city !== undefined
                  ? String(body.customerDetails.city)
                  : undefined,
              address:
                body.customerDetails.address !== undefined
                  ? String(body.customerDetails.address)
                  : undefined,
              pincode:
                body.customerDetails.pincode !== undefined
                  ? String(body.customerDetails.pincode)
                  : undefined,
              deliverySlot:
                body.customerDetails.deliverySlot !== undefined
                  ? String(body.customerDetails.deliverySlot)
                  : undefined,
            }
          : undefined,
      activityBy: session.name,
    });

    if (!updated) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    return NextResponse.json({ order: serializeOrder(updated) });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to update order";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner", "Manager"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { id } = await params;
    if (!isValidDocId(id)) {
      return NextResponse.json({ error: "Invalid order ID" }, { status: 400 });
    }

    const db = getDb();
    const ref = db.collection(COLLECTIONS.orders).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const existing = snap.data() as DbOrder;
    const isAbandonedUnpaid =
      existing.status === "Pending" &&
      existing.paymentStatus !== "Paid" &&
      existing.paymentStatus !== "COD Pending";
    const isCancelledUnpaid =
      existing.status === "Cancelled" &&
      existing.paymentStatus !== "Paid" &&
      existing.paymentStatus !== "Refunded";

    if (!isAbandonedUnpaid && !isCancelledUnpaid) {
      return NextResponse.json(
        {
          error:
            "Only unpaid abandoned Pending orders or unpaid Cancelled orders can be deleted. Cancel active orders instead.",
        },
        { status: 409 }
      );
    }

    await ref.delete();
    await logAdminActivity({
      title: `Deleted unpaid ${existing.status.toLowerCase()} order ${id}`,
      by: session.name,
      dotColor: "bg-[#991B1B]",
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete order error:", err);
    return NextResponse.json(
      { error: "Failed to delete order" },
      { status: 500 }
    );
  }
}
