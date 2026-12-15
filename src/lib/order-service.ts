import { FieldValue } from "firebase-admin/firestore";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import {
  getEffectiveUnitPrice,
  checkPincodeServiceability,
  computeCouponDiscount,
  isValidDocId,
} from "@/lib/utils";
import {
  SHOWROOM,
  type CouponRecord,
  type OrderRecord,
  type Product,
} from "@/data/store";
import type { DbOrder, DbProduct } from "@/lib/serializers";

export const ALLOWED_ORDER_STATUSES: ReadonlySet<OrderRecord["status"]> = new Set([
  "Pending",
  "Confirmed",
  "Packed",
  "Dispatched",
  "Delivered",
  "Cancelled",
]);

export const ALLOWED_PAYMENT_STATUSES: ReadonlySet<OrderRecord["paymentStatus"]> =
  new Set(["Paid", "COD Pending", "Awaiting Gateway", "Failed", "Refunded"]);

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

  const resolvedProducts = new Map<string, { product: DbProduct; qty: number }>();
  for (const rawItem of lineRequests) {
    if (!rawItem || typeof rawItem !== "object") {
      throw new Error("Invalid cart item");
    }
    const rawProductId =
      rawItem.productId !== undefined ? String(rawItem.productId).trim() : "";
    const rawSku = rawItem.sku !== undefined ? String(rawItem.sku).trim() : "";
    if (!rawProductId && !rawSku) {
      throw new Error("Each cart item must specify a productId or sku");
    }
    const parsedQty =
      rawItem.qty === undefined || rawItem.qty === null ? 1 : Number(rawItem.qty);
    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      throw new Error("Item quantity must be a positive whole number");
    }

    let dbProduct: DbProduct | null = null;
    if (rawProductId) {
      if (!isValidDocId(rawProductId)) {
        throw new Error("Invalid product ID in cart");
      }
      const snap = await db.collection(COLLECTIONS.products).doc(rawProductId).get();
      if (snap.exists) {
        dbProduct = snap.data() as DbProduct;
      }
    }
    if (!dbProduct && rawSku) {
      const qSnap = await db
        .collection(COLLECTIONS.products)
        .where("sku", "==", rawSku)
        .limit(1)
        .get();
      if (!qSnap.empty) {
        dbProduct = qSnap.docs[0].data() as DbProduct;
      }
    }

    if (!dbProduct) {
      throw new Error(`Product ${rawSku || rawProductId} not found`);
    }
    if (dbProduct.status !== "Published") {
      throw new Error(`${dbProduct.name} is currently unavailable`);
    }

    const prev = resolvedProducts.get(dbProduct.id);
    if (prev) {
      prev.qty += parsedQty;
    } else {
      resolvedProducts.set(dbProduct.id, { product: dbProduct, qty: parsedQty });
    }
  }

  if (resolvedProducts.size === 0) {
    throw new Error("Cart is empty");
  }

  for (const { product: dbProduct, qty } of resolvedProducts.values()) {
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
  const normalizedCode =
    typeof couponCode === "string" ? couponCode.trim().toUpperCase() : "";
  if (normalizedCode) {
    if (!isValidDocId(normalizedCode)) {
      throw new Error("Invalid coupon code format.");
    }
    const couponSnap = await db
      .collection(COLLECTIONS.coupons)
      .doc(normalizedCode)
      .get();
    if (!couponSnap.exists) {
      throw new Error(`Coupon "${normalizedCode}" does not exist.`);
    }
    const coupon = couponSnap.data() as CouponRecord;
    const computed = computeCouponDiscount(linePricingEntries, coupon);
    if (computed.discount <= 0) {
      throw new Error(
        `Coupon "${normalizedCode}" is inactive or your cart does not meet its eligibility / minimum order requirement.`
      );
    }
    discount = computed.discount;
    validCouponCode = coupon.code;
  }

  const settingsSnap = await db.collection(COLLECTIONS.settings).doc("main").get();
  const settingsData = settingsSnap.exists
    ? { ...SHOWROOM, ...settingsSnap.data() }
    : { ...SHOWROOM };
  const gstRate =
    Number.isFinite(Number(settingsData.gstRatePercent)) &&
    Number(settingsData.gstRatePercent) >= 0
      ? Number(settingsData.gstRatePercent) / 100
      : 0.18;
  const freeThreshold =
    Number.isFinite(Number(settingsData.freeShippingThreshold)) &&
    Number(settingsData.freeShippingThreshold) >= 0
      ? Number(settingsData.freeShippingThreshold)
      : 2000;
  const minParcelOrder =
    Number.isFinite(Number(settingsData.minParcelOrder)) &&
    Number(settingsData.minParcelOrder) >= 0
      ? Number(settingsData.minParcelOrder)
      : 500;
  const tnShippingFee =
    Number.isFinite(Number(settingsData.tnShippingFee)) &&
    Number(settingsData.tnShippingFee) >= 0
      ? Number(settingsData.tnShippingFee)
      : 120;
  const southIndiaShippingFee =
    Number.isFinite(Number(settingsData.southIndiaShippingFee)) &&
    Number(settingsData.southIndiaShippingFee) >= 0
      ? Number(settingsData.southIndiaShippingFee)
      : 180;

  const taxable = Math.max(0, subtotal - discount);
  const gst = Math.round(taxable * gstRate);
  const isPickup = options?.deliveryMode === "pickup";
  const pinInfo = checkPincodeServiceability(String(options?.pincode || "625001"), {
    tnShippingFee,
    southIndiaShippingFee,
  });
  const shipping = isPickup || subtotal >= freeThreshold ? 0 : pinInfo.baseShipping;
  const total = taxable + gst + shipping;

  return {
    orderItemsData,
    subtotal,
    discount,
    gst,
    shipping,
    total,
    validCouponCode,
    minParcelOrder,
  };
}

function buildQtyByProduct(
  items: { productId?: string; qty?: number }[] | undefined
): Map<string, number> {
  const qtyByProduct = new Map<string, number>();
  for (const item of items || []) {
    if (item.productId) {
      qtyByProduct.set(
        item.productId,
        (qtyByProduct.get(item.productId) ?? 0) + Number(item.qty || 0)
      );
    }
  }
  return qtyByProduct;
}

function hasOrderStockDeducted(existing: DbOrder): boolean {
  if (typeof existing.stockDeducted === "boolean") {
    return existing.stockDeducted;
  }
  return existing.status !== "Pending" || existing.paymentStatus === "Paid";
}

export async function createCodOrderWithStock(
  order: DbOrder & { items: (DbOrder["items"][number] & { productId?: string })[] },
  paymentStatus: "COD Pending" | "Paid" = "COD Pending"
): Promise<DbOrder> {
  const db = getDb();
  const orderRef = db.collection(COLLECTIONS.orders).doc(order.id);

  return db.runTransaction(async (tx) => {
    const qtyByProduct = buildQtyByProduct(order.items);
    const productSnaps = new Map<
      string,
      FirebaseFirestore.DocumentSnapshot<FirebaseFirestore.DocumentData>
    >();

    for (const productId of qtyByProduct.keys()) {
      const snap = await tx.get(db.collection(COLLECTIONS.products).doc(productId));
      productSnaps.set(productId, snap);
    }

    const effectiveCoupon = order.discount > 0 ? order.couponCode : null;
    const couponRef = effectiveCoupon
      ? db.collection(COLLECTIONS.coupons).doc(effectiveCoupon)
      : null;
    const couponSnap = couponRef ? await tx.get(couponRef) : null;

    for (const [productId, totalQty] of qtyByProduct.entries()) {
      const snap = productSnaps.get(productId);
      if (!snap?.exists) throw new Error("Ordered product no longer exists");
      const prod = snap.data() as DbProduct;
      const available = Number(prod.stock || 0);
      if (available < totalQty) {
        throw new Error(`Insufficient stock for ${prod.name}`);
      }
      tx.update(snap.ref, { stock: available - totalQty });
    }

    if (couponRef && couponSnap?.exists) {
      tx.update(couponRef, { uses: FieldValue.increment(1) });
    }

    const persisted: DbOrder = {
      ...order,
      status: "Confirmed",
      paymentStatus,
      stockDeducted: true,
    };
    tx.create(orderRef, persisted);

    const actRef = db.collection(COLLECTIONS.adminActivity).doc();
    tx.set(actRef, {
      id: actRef.id,
      title: `New Order ${persisted.id} confirmed (${paymentStatus})`,
      by: paymentStatus === "Paid" ? "Coupon Checkout" : "COD Checkout",
      time: "Just now",
      dotColor: "bg-[#15803D]",
      createdAtMs: Date.now(),
    });

    return persisted;
  });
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

    const isCancelled = existing.status === "Cancelled";
    const alreadyDeducted = hasOrderStockDeducted(existing);
    const shouldDeductNow = !alreadyDeducted && !isCancelled;

    const qtyByProduct = buildQtyByProduct(existing.items);
    const productSnaps = new Map<
      string,
      FirebaseFirestore.DocumentSnapshot<FirebaseFirestore.DocumentData>
    >();

    if (shouldDeductNow) {
      for (const productId of qtyByProduct.keys()) {
        const snap = await tx.get(
          db.collection(COLLECTIONS.products).doc(productId)
        );
        productSnaps.set(productId, snap);
      }
    }

    const effectiveCoupon =
      existing.discount > 0 ? existing.couponCode ?? params.couponCode ?? null : null;
    const couponRef = effectiveCoupon
      ? db.collection(COLLECTIONS.coupons).doc(effectiveCoupon)
      : null;
    const couponSnap =
      shouldDeductNow && couponRef ? await tx.get(couponRef) : null;

    if (shouldDeductNow) {
      for (const [productId, totalQty] of qtyByProduct.entries()) {
        const snap = productSnaps.get(productId);
        if (!snap?.exists) {
          throw new Error("Ordered product no longer exists");
        }
        const prod = snap.data() as DbProduct;
        const available = Number(prod.stock || 0);
        if (available < totalQty) {
          throw new Error(`Insufficient stock for ${prod.name}`);
        }
        tx.update(snap.ref, { stock: available - totalQty });
      }

      if (couponRef && couponSnap?.exists) {
        tx.update(couponRef, { uses: FieldValue.increment(1) });
      }
    }

    const nextPaymentId = params.paymentId ?? existing.razorpayPaymentId;
    const nextSignature = params.signature ?? existing.razorpaySignature;
    // Preserve Packed/Dispatched/Delivered and do not resurrect Cancelled orders
    const nextStatus: OrderRecord["status"] =
      existing.status === "Pending" ? "Confirmed" : existing.status;
    const nextStockDeducted = shouldDeductNow ? true : alreadyDeducted;

    tx.update(orderRef, {
      status: nextStatus,
      paymentStatus: params.paymentStatus,
      razorpayPaymentId: nextPaymentId ?? null,
      razorpaySignature: nextSignature ?? null,
      stockDeducted: nextStockDeducted,
    });

    if (shouldDeductNow) {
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
      status: nextStatus,
      paymentStatus: params.paymentStatus,
      razorpayPaymentId: nextPaymentId ?? undefined,
      razorpaySignature: nextSignature ?? null,
      stockDeducted: nextStockDeducted,
    };
  });
}

export async function updateOrderStatusWithInventory(params: {
  orderId: string;
  status: OrderRecord["status"];
  paymentStatus?: OrderRecord["paymentStatus"];
  trackingNumber?: string;
  cancellationReason?: string;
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

    const nextPaymentStatus = params.paymentStatus ?? existing.paymentStatus;
    if (
      params.status !== "Pending" &&
      params.status !== "Cancelled" &&
      nextPaymentStatus !== "Paid" &&
      nextPaymentStatus !== "COD Pending"
    ) {
      throw new Error(
        "Cannot confirm or fulfill an unpaid or refunded order. Verify or mark payment as Paid first."
      );
    }
    if (nextPaymentStatus === "Refunded" && params.status !== "Cancelled") {
      throw new Error("Refunded payment status requires order status to be Cancelled.");
    }
    if (nextPaymentStatus === "Paid" && params.status === "Pending") {
      throw new Error(
        "Paid orders cannot be reverted to Pending. Cancel the order if you need to restore stock."
      );
    }

    const wasStockDeducted = hasOrderStockDeducted(existing);
    const shouldHoldStock =
      params.status !== "Cancelled" && params.status !== "Pending";
    const shouldRestoreStock = wasStockDeducted && !shouldHoldStock;
    const shouldDeductStock = !wasStockDeducted && shouldHoldStock;

    const qtyByProduct = buildQtyByProduct(existing.items);
    const productSnaps = new Map<
      string,
      FirebaseFirestore.DocumentSnapshot<FirebaseFirestore.DocumentData>
    >();

    if (shouldRestoreStock || shouldDeductStock) {
      for (const item of existing.items || []) {
        if (!item.productId && item.sku) {
          const skuSnap = await tx.get(
            db.collection(COLLECTIONS.products).where("sku", "==", item.sku).limit(1)
          );
          if (!skuSnap.empty) {
            const docSnap = skuSnap.docs[0];
            qtyByProduct.set(
              docSnap.id,
              (qtyByProduct.get(docSnap.id) ?? 0) + Number(item.qty || 0)
            );
            productSnaps.set(docSnap.id, docSnap);
          }
        }
      }
      for (const productId of qtyByProduct.keys()) {
        if (!productSnaps.has(productId)) {
          const snap = await tx.get(
            db.collection(COLLECTIONS.products).doc(productId)
          );
          productSnaps.set(productId, snap);
        }
      }
    }

    const effectiveCoupon =
      existing.discount > 0 && existing.couponCode ? existing.couponCode : null;
    const couponRef = effectiveCoupon
      ? db.collection(COLLECTIONS.coupons).doc(effectiveCoupon)
      : null;
    const couponSnap =
      (shouldRestoreStock || shouldDeductStock) && couponRef
        ? await tx.get(couponRef)
        : null;

    if (shouldRestoreStock) {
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
    } else if (shouldDeductStock) {
      for (const [productId, totalQty] of qtyByProduct.entries()) {
        const snap = productSnaps.get(productId);
        if (snap?.exists) {
          const prod = snap.data() as DbProduct;
          if (Number(prod.stock || 0) < totalQty) {
            throw new Error(`Insufficient stock for ${prod.name}`);
          }
          tx.update(snap.ref, { stock: Number(prod.stock || 0) - totalQty });
        }
      }
      if (couponRef && couponSnap?.exists) {
        tx.update(couponRef, { uses: FieldValue.increment(1) });
      }
    }

    const patch: Record<string, unknown> = {
      status: params.status,
      stockDeducted: shouldHoldStock,
    };
    if (params.paymentStatus !== undefined) {
      patch.paymentStatus = params.paymentStatus;
    }
    if (params.trackingNumber !== undefined) {
      patch.trackingNumber = params.trackingNumber;
    }
    if (params.cancellationReason !== undefined) {
      patch.cancellationReason = params.cancellationReason;
    }
    tx.update(orderRef, patch);

    const willCancel = params.status === "Cancelled";
    const paySuffix =
      params.paymentStatus && params.paymentStatus !== existing.paymentStatus
        ? ` (${params.paymentStatus})`
        : "";
    const actRef = db.collection(COLLECTIONS.adminActivity).doc();
    tx.set(actRef, {
      id: actRef.id,
      title: `Updated Order ${params.orderId} to ${params.status}${paySuffix}`,
      by: params.activityBy,
      time: "Just now",
      dotColor: willCancel ? "bg-[#991B1B]" : "bg-[#C8430A]",
      createdAtMs: Date.now(),
    });

    return {
      ...existing,
      status: params.status,
      paymentStatus: nextPaymentStatus,
      stockDeducted: shouldHoldStock,
      cancellationReason:
        params.cancellationReason !== undefined
          ? params.cancellationReason
          : existing.cancellationReason,
      trackingNumber:
        params.trackingNumber !== undefined
          ? params.trackingNumber
          : existing.trackingNumber,
    } as DbOrder;
  });
}
