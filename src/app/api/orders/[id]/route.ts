import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser, canAccessOrder } from "@/lib/auth";
import { serializeOrder, type DbOrder } from "@/lib/serializers";
import {
  ALLOWED_ORDER_STATUSES,
  updateOrderStatusWithInventory,
} from "@/lib/order-service";
import type { OrderRecord } from "@/data/store";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureDatabaseSeeded();
  const { id } = await params;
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
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Admin authorization required" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await request.json();
    const nextStatus = String(body.status || "") as OrderRecord["status"];
    if (!ALLOWED_ORDER_STATUSES.has(nextStatus)) {
      return NextResponse.json(
        { error: "Invalid order status value" },
        { status: 400 }
      );
    }

    const updated = await updateOrderStatusWithInventory({
      orderId: id,
      status: nextStatus,
      trackingNumber:
        body.trackingNumber !== undefined
          ? String(body.trackingNumber)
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
