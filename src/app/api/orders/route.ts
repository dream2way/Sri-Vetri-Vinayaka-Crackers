import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser, grantOrderAccessCookie, canAccessOrder } from "@/lib/auth";
import { serializeOrder } from "@/lib/serializers";
import { getEffectiveUnitPrice, checkPincodeServiceability } from "@/lib/utils";
import type { Product } from "@/data/store";

export async function GET(request: Request) {
  await ensureDatabaseSeeded();
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (id) {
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

  const session = await getSessionUser();
  if (!session) return NextResponse.json({ orders: [] });

  const orders = await prisma.order.findMany({
    where: session.role === "ADMIN" ? undefined : { userId: session.userId },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ orders: orders.map(serializeOrder) });
}

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const session = await getSessionUser();
    const body = await request.json();

    const lineRequests = Array.isArray(body.items) ? body.items : [];
    if (lineRequests.length === 0) {
      return NextResponse.json({ error: "Order must include at least one item" }, { status: 400 });
    }

    const orderId = `SVV-ORD-2026-${Math.floor(1050 + Math.random() * 8900)}`;
    const dateStr = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const created = await prisma.$transaction(async (tx) => {
      let subtotal = 0;
      const orderItemsData: {
        productId: string;
        sku: string;
        name: string;
        category: string;
        qty: number;
        unitPrice: number;
      }[] = [];

      for (const reqItem of lineRequests) {
        const dbProduct = await tx.product.findFirst({
          where: {
            OR: [{ id: String(reqItem.productId || "") }, { sku: String(reqItem.sku || "") }],
          },
        });
        if (!dbProduct) {
          throw new Error(`Product ${reqItem.sku || reqItem.productId} not found`);
        }
        const qty = Math.max(1, Number(reqItem.qty || 1));
        if (dbProduct.stock < qty) {
          throw new Error(`Insufficient stock for ${dbProduct.name}`);
        }

        const parsedProduct = {
          ...dbProduct,
          bulkTiers: JSON.parse(dbProduct.bulkTiersJson || "[]"),
        } as unknown as Product;
        const unitPrice = getEffectiveUnitPrice(parsedProduct, qty);
        subtotal += unitPrice * qty;

        orderItemsData.push({
          productId: dbProduct.id,
          sku: dbProduct.sku,
          name: dbProduct.name,
          category: dbProduct.categoryName,
          qty,
          unitPrice,
        });

        await tx.product.update({
          where: { id: dbProduct.id },
          data: { stock: { decrement: qty } },
        });
      }

      let discount = 0;
      const couponCode = body.couponCode ? String(body.couponCode).trim().toUpperCase() : "";
      if (couponCode) {
        const coupon = await tx.coupon.findUnique({ where: { code: couponCode } });
        if (coupon && coupon.status === "Active" && subtotal >= coupon.minOrder) {
          discount =
            coupon.discountType === "percent"
              ? Math.round((subtotal * coupon.value) / 100)
              : coupon.value;
          await tx.coupon.update({
            where: { code: coupon.code },
            data: { uses: { increment: 1 } },
          });
        }
      }

      const taxable = Math.max(0, subtotal - discount);
      const gst = Math.round(taxable * 0.18);
      const isPickup = body.deliveryMode === "pickup";
      const pinInfo = checkPincodeServiceability(String(body.pincode || "625001"));
      const shipping = isPickup || subtotal >= 2000 ? 0 : pinInfo.baseShipping;
      const total = taxable + gst + shipping;

      const order = await tx.order.create({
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
          paymentStatus: body.paymentMethod === "Cash on Delivery" ? "COD Pending" : "Paid",
          status: "Confirmed",
          subtotal,
          discount,
          gst,
          shipping,
          total,
          items: { create: orderItemsData },
        },
        include: { items: true },
      });

      await tx.adminActivity.create({
        data: {
          title: `New Order ${order.id} placed by ${order.customerName}`,
          by: "Online Storefront",
          time: "Just now",
          dotColor: "bg-[#15803D]",
        },
      });

      return order;
    });

    await grantOrderAccessCookie(created.id);
    return NextResponse.json({ order: serializeOrder(created) });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create order";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
