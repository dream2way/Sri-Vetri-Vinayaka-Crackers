import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser, canAccessOrder } from "@/lib/auth";
import { serializeOrder, type DbOrder } from "@/lib/serializers";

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
    const db = getDb();
    const ref = db.collection(COLLECTIONS.orders).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const patch: Record<string, unknown> = { status: String(body.status) };
    if (body.trackingNumber !== undefined) {
      patch.trackingNumber = String(body.trackingNumber);
    }

    await ref.update(patch);
    const updated = {
      ...(snap.data() as DbOrder),
      ...patch,
      id,
    } as DbOrder;

    await logAdminActivity({
      title: `Updated Order ${id} to ${updated.status}`,
      by: session.name,
      dotColor: "bg-[#C8430A]",
    });

    return NextResponse.json({ order: serializeOrder(updated) });
  } catch (err) {
    console.error("Update order error:", err);
    return NextResponse.json(
      { error: "Failed to update order" },
      { status: 500 }
    );
  }
}
