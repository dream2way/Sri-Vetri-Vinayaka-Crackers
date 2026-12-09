import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser, canAccessOrder } from "@/lib/auth";
import { serializeOrder } from "@/lib/serializers";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  await ensureDatabaseSeeded();
  const { id } = await params;
  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true },
  });
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
  if (!(await canAccessOrder(order))) {
    return NextResponse.json({ error: "Authorization required to view this order" }, { status: 403 });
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
      return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });
    }
    const { id } = await params;
    const body = await request.json();

    const updated = await prisma.order.update({
      where: { id },
      data: {
        status: String(body.status),
        trackingNumber:
          body.trackingNumber !== undefined ? String(body.trackingNumber) : undefined,
      },
      include: { items: true },
    });

    await prisma.adminActivity.create({
      data: {
        title: `Updated Order ${id} to ${updated.status}`,
        by: session.name,
        time: "Just now",
        dotColor: "bg-[#C8430A]",
      },
    });

    return NextResponse.json({ order: serializeOrder(updated) });
  } catch (err) {
    console.error("Update order error:", err);
    return NextResponse.json({ error: "Failed to update order" }, { status: 500 });
  }
}
