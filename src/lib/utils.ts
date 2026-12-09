import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { CouponRecord, Product } from "@/data/store";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function discountPercent(mrp: number, price: number): number {
  if (mrp <= 0 || price >= mrp) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

/**
 * Returns the lowest applicable unit price from the product's bulkTiers
 * for the given box quantity, falling back to base selling price.
 */
export function getEffectiveUnitPrice(product: Product, quantity: number): number {
  if (!product.bulkTiers || product.bulkTiers.length === 0) return product.price;
  const matched = [...product.bulkTiers]
    .filter((tier) => quantity >= tier.minQty)
    .sort((a, b) => b.minQty - a.minQty)[0];
  return matched ? matched.unitPrice : product.price;
}

export interface PincodeEstimate {
  valid: boolean;
  serviceable: boolean;
  zoneLabel: string;
  etaDays: string;
  baseShipping: number;
}

export function checkPincodeServiceability(pincode: string): PincodeEstimate {
  const clean = pincode.trim();
  if (!/^\d{6}$/.test(clean)) {
    return {
      valid: false,
      serviceable: false,
      zoneLabel: "Enter a valid 6-digit Indian pincode",
      etaDays: "—",
      baseShipping: 120,
    };
  }
  // Tamil Nadu & Puducherry (60xxxx - 64xxxx)
  if (/^6[0-4]/.test(clean)) {
    return {
      valid: true,
      serviceable: true,
      zoneLabel: "Tamil Nadu / Puducherry Express Parcel Hub",
      etaDays: "1–3 business days",
      baseShipping: 120,
    };
  }
  // Neighbouring South India states (5xxxx, 67-69xxxx)
  if (/^(5[0-9]|6[7-9])/.test(clean)) {
    return {
      valid: true,
      serviceable: true,
      zoneLabel: "South India Authorized Road Carrier",
      etaDays: "3–5 business days",
      baseShipping: 180,
    };
  }
  return {
    valid: true,
    serviceable: false,
    zoneLabel: "Showroom pickup or custom bulk transport enquiry required outside South India",
    etaDays: "5–8 days (Enquiry)",
    baseShipping: 320,
  };
}

export function calculateCartTotals(
  entries: { product: Product; quantity: number }[],
  coupon: CouponRecord | undefined,
  options?: { isPickup?: boolean; baseShipping?: number }
) {
  const subtotal = entries.reduce(
    (sum, e) => sum + getEffectiveUnitPrice(e.product, e.quantity) * e.quantity,
    0
  );
  const mrpTotal = entries.reduce((sum, e) => sum + e.product.mrp * e.quantity, 0);
  const tierSavings = entries.reduce(
    (sum, e) =>
      sum + Math.max(0, e.product.price - getEffectiveUnitPrice(e.product, e.quantity)) * e.quantity,
    0
  );

  let discount = 0;
  if (coupon && coupon.status === "Active" && subtotal >= coupon.minOrder) {
    discount =
      coupon.discountType === "percent"
        ? Math.round((subtotal * coupon.value) / 100)
        : coupon.value;
  }

  const taxable = Math.max(0, subtotal - discount);
  const gst = Math.round(taxable * 0.18);
  const baseShipping = options?.baseShipping ?? 120;
  const shipping =
    options?.isPickup || subtotal === 0 || subtotal >= 2000 ? 0 : baseShipping;
  const total = taxable + gst + shipping;

  return {
    subtotal,
    mrpTotal,
    tierSavings,
    discount,
    taxable,
    gst,
    shipping,
    total,
  };
}
