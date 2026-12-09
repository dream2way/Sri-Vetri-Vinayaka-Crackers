import { prisma } from "@/lib/prisma";
import { getEffectiveUnitPrice, checkPincodeServiceability } from "@/lib/utils";
import type { Product } from "@/data/store";

export interface LineInput {
  productId?: string;
  sku?: string;
  qty: number;
}

export async function priceOrderItemsFromDb(
  lineRequests: LineInput[],
  couponCode?: string,
  options?: { deliveryMode?: string; pincode?: string }
) {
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
    const dbProduct = await prisma.product.findFirst({
      where: {
        OR: [
          { id: String(reqItem.productId || "") },
          { sku: String(reqItem.sku || "") },
        ],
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
  }

  let discount = 0;
  let validCouponCode: string | null = null;
  const normalizedCode = couponCode ? couponCode.trim().toUpperCase() : "";
  if (normalizedCode) {
    const coupon = await prisma.coupon.findUnique({ where: { code: normalizedCode } });
    if (coupon && coupon.status === "Active" && subtotal >= coupon.minOrder) {
      discount =
        coupon.discountType === "percent"
          ? Math.round((subtotal * coupon.value) / 100)
          : coupon.value;
      validCouponCode = coupon.code;
    }
  }

  const taxable = Math.max(0, subtotal - discount);
  const gst = Math.round(taxable * 0.18);
  const isPickup = options?.deliveryMode === "pickup";
  const pinInfo = checkPincodeServiceability(String(options?.pincode || "625001"));
  const shipping = isPickup || subtotal >= 2000 ? 0 : pinInfo.baseShipping;
  const total = taxable + gst + shipping;

  return {
    orderItemsData,
    subtotal,
    discount,
    gst,
    shipping,
    total,
    validCouponCode,
  };
}

export async function confirmOrderAndDeductStock(params: {
  orderId: string;
  paymentId?: string;
  signature?: string;
  paymentStatus: "Paid" | "COD Pending";
  couponCode?: string | null;
  activityBy: string;
}) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { id: params.orderId },
      include: { items: true },
    });
    if (!existing) throw new Error("Order not found");

    // Idempotent guard: only deduct stock once
    const alreadyPaidOrConfirmed =
      existing.status !== "Pending" || existing.paymentStatus === "Paid";

    if (!alreadyPaidOrConfirmed) {
      for (const item of existing.items) {
        if (item.productId) {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.qty } },
          });
        }
      }

      if (params.couponCode) {
        await tx.coupon
          .update({
            where: { code: params.couponCode },
            data: { uses: { increment: 1 } },
          })
          .catch(() => {});
      }
    }

    const updated = await tx.order.update({
      where: { id: params.orderId },
      data: {
        status: "Confirmed",
        paymentStatus: params.paymentStatus,
        razorpayPaymentId: params.paymentId ?? existing.razorpayPaymentId,
        razorpaySignature: params.signature ?? existing.razorpaySignature,
      },
      include: { items: true },
    });

    if (!alreadyPaidOrConfirmed) {
      await tx.adminActivity.create({
        data: {
          title: `Payment verified for ${updated.id} (${params.paymentStatus})`,
          by: params.activityBy,
          time: "Just now",
          dotColor: "bg-[#15803D]",
        },
      });
    }

    return updated;
  });
}
