import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { serializeCoupon } from "@/lib/serializers";

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });
    }
    const body = await request.json();
    const code = String(body.code || "").trim().toUpperCase();
    if (!code) return NextResponse.json({ error: "Coupon code required" }, { status: 400 });

    const existing = await prisma.coupon.findUnique({ where: { code } });
    if (existing) {
      return NextResponse.json(
        { error: `Coupon code "${code}" already exists.` },
        { status: 409 }
      );
    }

    const created = await prisma.coupon.create({
      data: {
        code,
        title: String(body.title || `${code} Festive Offer`),
        discountType: body.discountType === "flat" ? "flat" : "percent",
        value: Number(body.value || 10),
        minOrder: Number(body.minOrder || 1000),
        status: "Active",
        uses: 0,
      },
    });

    await prisma.adminActivity.create({
      data: {
        title: `Created coupon ${created.code}`,
        by: session.name,
        time: "Just now",
        dotColor: "bg-[#15803D]",
      },
    });

    return NextResponse.json({ coupon: serializeCoupon(created) });
  } catch (err) {
    console.error("Create coupon error:", err);
    return NextResponse.json({ error: "Failed to create coupon" }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });
    }
    const body = await request.json();
    const code = String(body.code || "").trim().toUpperCase();
    const current = await prisma.coupon.findUnique({ where: { code } });
    if (!current) return NextResponse.json({ error: "Coupon not found" }, { status: 404 });

    const updated = await prisma.coupon.update({
      where: { code },
      data: { status: current.status === "Active" ? "Expired" : "Active" },
    });

    return NextResponse.json({ coupon: serializeCoupon(updated) });
  } catch (err) {
    console.error("Toggle coupon error:", err);
    return NextResponse.json({ error: "Failed to toggle coupon" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const code = (searchParams.get("code") || "").trim().toUpperCase();
    if (!code) return NextResponse.json({ error: "Coupon code required" }, { status: 400 });

    await prisma.coupon.delete({ where: { code } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete coupon error:", err);
    return NextResponse.json({ error: "Failed to delete coupon" }, { status: 500 });
  }
}
