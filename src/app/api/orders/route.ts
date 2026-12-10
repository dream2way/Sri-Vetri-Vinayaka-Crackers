import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser, canAccessOrder } from "@/lib/auth";
import { serializeOrder, type DbOrder } from "@/lib/serializers";
import { isValidDocId } from "@/lib/utils";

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
