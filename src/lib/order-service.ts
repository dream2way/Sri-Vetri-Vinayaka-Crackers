import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import {
  getEffectiveUnitPrice,
  checkPincodeServiceability,
  computeCouponDiscount,
} from "@/lib/utils";
import type { CouponRecord, OrderRecord, Product } from "@/data/store";
import type { DbOrder, DbProduct } from "@/lib/serializers";

export const ALLOWED_ORDER_STATUSES: ReadonlySet<OrderRecord["status"]> = new Set([
  "Pending",
  "Confirmed",
  "Packed",
  "Dispatched",
  "Delivered",
  "Cancelled",
]);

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
  const db = getDb();
  let subtotal = 0;
  const orderItemsData: {
    productId: string;
    sku: string;
    name: string;
    category: string;
    qty: number;
    unitPrice: number;
  }[] = [];

  const linePricingEntries: {
    product: { id: string; categorySlug: string };
    lineSubtotal: number;
  }[] = [];

  const mergedRequests = new Map<string, LineInput>();
  for (const reqItem of lineRequests) {
    const key = String(reqItem.productId || reqItem.sku || "");
    if (!key) continue;
    const qty = Math.max(1, Number(reqItem.qty || 1));
    const prev = mergedRequests.get(key);
    if (prev) {
      prev.qty += qty;
    } else {
      mergedRequests.set(key, {
        productId: reqItem.productId,
        sku: reqItem.sku,
        qty,
      });
    }
  }

  for (const reqItem of mergedRequests.values()) {
    let dbProduct: DbProduct | null = null;
    if (reqItem.productId) {
      const snap = await db
        .collection(COLLECTIONS.products)
        .doc(String(reqItem.productId))
        .get();
      if (snap.exists) {
        dbProduct = snap.data() as DbProduct;
      }
    }
    if (!dbProduct && reqItem.sku) {
      const qSnap = await db
        .collection(COLLECTIONS.products)
        .where("sku", "==", String(reqItem.sku))
        .limit(1)
        .get();
      if (!qSnap.empty) {
        dbProduct = qSnap.docs[0].data() as DbProduct;
      }
    }

    if (!dbProduct) {
      throw new Error(`Product ${reqItem.sku || reqItem.productId} not found`);
    }
    if (dbProduct.status !== "Published") {
      throw new Error(`${dbProduct.name} is currently unavailable`);
    }

    const qty = Math.max(1, Number(reqItem.qty || 1));
    if (dbProduct.stock < qty) {
      throw new Error(`Insufficient stock for ${dbProduct.name}`);
    }

    const unitPrice = getEffectiveUnitPrice(dbProduct as Product, qty);
    const lineSubtotal = unitPrice * qty;
    subtotal += lineSubtotal;

    linePricingEntries.push({
      product: { id: dbProduct.id, categorySlug: dbProduct.categorySlug },
      lineSubtotal,
    });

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
    const couponSnap = await db
      .collection(COLLECTIONS.coupons)
      .doc(normalizedCode)
      .get();
    if (couponSnap.exists) {
      const coupon = couponSnap.data() as CouponRecord;
      const computed = computeCouponDiscount(linePricingEntries, coupon);
      if (computed.discount > 0) {
        discount = computed.discount;
        validCouponCode = coupon.code;
      }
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
}): Promise<DbOrder> {
  const db = getDb();
  const orderRef = db.collection(COLLECTIONS.orders).doc(params.orderId);

  return db.runTransaction(async (tx) => {
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) throw new Error("Order not found");
    const existing = orderSnap.data() as DbOrder & {
      items: (DbOrder["items"][number] & { productId?: string })[];
    };

    const alreadyPaidOrConfirmed =
      existing.status !== "Pending" || existing.paymentStatus === "Paid";

    // Firestore requires all reads before any writes in a transaction
    const qtyByProduct = new Map<string, number>();
    const productSnaps = new Map<
      string,
      FirebaseFirestore.DocumentSnapshot<FirebaseFirestore.DocumentData>
    >();

    if (!alreadyPaidOrConfirmed) {
      for (const item of existing.items || []) {
        if (item.productId) {
          qtyByProduct.set(
            item.productId,
            (qtyByProduct.get(item.productId) ?? 0) + Number(item.qty || 0)
          );
        }
      }
      for (const productId of qtyByProduct.keys()) {
        const snap = await tx.get(
          db.collection(COLLECTIONS.products).doc(productId)
        );
        productSnaps.set(productId, snap);
      }
    }

    const couponRef = params.couponCode
      ? db.collection(COLLECTIONS.coupons).doc(params.couponCode)
      : null;
    const couponSnap =
      !alreadyPaidOrConfirmed && couponRef ? await tx.get(couponRef) : null;

    if (!alreadyPaidOrConfirmed) {
      for (const [productId, totalQty] of qtyByProduct.entries()) {
        const snap = productSnaps.get(productId);
        if (snap?.exists) {
          const prod = snap.data() as DbProduct;
          if (prod.stock < totalQty) {
            throw new Error(`Insufficient stock for ${prod.name}`);
          }
          tx.update(snap.ref, { stock: prod.stock - totalQty });
        }
      }

      if (couponRef && couponSnap?.exists) {
        tx.update(couponRef, { uses: FieldValue.increment(1) });
      }
    }

    const nextPaymentId = params.paymentId ?? existing.razorpayPaymentId;
    const nextSignature = params.signature ?? existing.razorpaySignature;

    tx.update(orderRef, {
      status: "Confirmed",
      paymentStatus: params.paymentStatus,
      razorpayPaymentId: nextPaymentId ?? null,
      razorpaySignature: nextSignature ?? null,
    });

    if (!alreadyPaidOrConfirmed) {
      const actRef = db.collection(COLLECTIONS.adminActivity).doc();
      tx.set(actRef, {
        id: actRef.id,
        title: `Payment verified for ${existing.id} (${params.paymentStatus})`,
        by: params.activityBy,
        time: "Just now",
        dotColor: "bg-[#15803D]",
        createdAtMs: Date.now(),
      });
    }

    return {
      ...existing,
      status: "Confirmed",
      paymentStatus: params.paymentStatus,
      razorpayPaymentId: nextPaymentId ?? undefined,
      razorpaySignature: nextSignature ?? null,
    };
  });
}

export async function updateOrderStatusWithInventory(params: {
  orderId: string;
  status: OrderRecord["status"];
  trackingNumber?: string;
  activityBy: string;
}): Promise<DbOrder | null> {
  const db = getDb();
  const orderRef = db.collection(COLLECTIONS.orders).doc(params.orderId);

  return db.runTransaction(async (tx) => {
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists) return null;

    const existing = orderSnap.data() as DbOrder & {
      items: (DbOrder["items"][number] & { productId?: string })[];
    };

    const wasStockDeducted =
      existing.status !== "Pending" || existing.paymentStatus === "Paid";
    const willCancel = params.status === "Cancelled";
    const isCancellingActive =
      wasStockDeducted && existing.status !== "Cancelled" && willCancel;
    const isRestoringCancelled =
      existing.status === "Cancelled" &&
      !willCancel &&
      params.status !== "Pending";

    const qtyByProduct = new Map<string, number>();
    const productSnaps = new Map<
      string,
      FirebaseFirestore.DocumentSnapshot<FirebaseFirestore.DocumentData>
    >();

    if (isCancellingActive || isRestoringCancelled) {
      for (const item of existing.items || []) {
        if (item.productId) {
          qtyByProduct.set(
            item.productId,
            (qtyByProduct.get(item.productId) ?? 0) + Number(item.qty || 0)
          );
        }
      }
      for (const productId of qtyByProduct.keys()) {
        const snap = await tx.get(
          db.collection(COLLECTIONS.products).doc(productId)
        );
        productSnaps.set(productId, snap);
      }
    }

    const couponRef = existing.couponCode
      ? db.collection(COLLECTIONS.coupons).doc(existing.couponCode)
      : null;
    const couponSnap =
      (isCancellingActive || isRestoringCancelled) && couponRef
        ? await tx.get(couponRef)
        : null;

    if (isCancellingActive) {
      for (const [productId, totalQty] of qtyByProduct.entries()) {
        const snap = productSnaps.get(productId);
        if (snap?.exists) {
          const prod = snap.data() as DbProduct;
          tx.update(snap.ref, { stock: Number(prod.stock || 0) + totalQty });
        }
      }
      if (couponRef && couponSnap?.exists) {
        const curUses = Number((couponSnap.data() as CouponRecord).uses || 0);
        if (curUses > 0) {
          tx.update(couponRef, { uses: curUses - 1 });
        }
      }
    } else if (isRestoringCancelled) {
      for (const [productId, totalQty] of qtyByProduct.entries()) {
        const snap = productSnaps.get(productId);
        if (snap?.exists) {
          const prod = snap.data() as DbProduct;
          if (Number(prod.stock || 0) < totalQty) {
            throw new Error(`Insufficient stock to restore ${prod.name}`);
          }
          tx.update(snap.ref, { stock: Number(prod.stock || 0) - totalQty });
        }
      }
      if (couponRef && couponSnap?.exists) {
        tx.update(couponRef, { uses: FieldValue.increment(1) });
      }
    }

    const patch: Record<string, unknown> = { status: params.status };
    if (params.trackingNumber !== undefined) {
      patch.trackingNumber = params.trackingNumber;
    }
    tx.update(orderRef, patch);

    const actRef = db.collection(COLLECTIONS.adminActivity).doc();
    tx.set(actRef, {
      id: actRef.id,
      title: `Updated Order ${params.orderId} to ${params.status}`,
      by: params.activityBy,
      time: "Just now",
      dotColor: willCancel ? "bg-[#991B1B]" : "bg-[#C8430A]",
      createdAtMs: Date.now(),
    });

    return {
      ...existing,
      ...patch,
      id: params.orderId,
    } as DbOrder;
  });
}
