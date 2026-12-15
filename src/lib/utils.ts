import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { CATEGORIES, type Category, type CouponRecord, type Product } from "@/data/store";

const CATEGORY_ORDER = new Map<string, number>(
  CATEGORIES.map((c, idx) => [c.slug, idx])
);

export function sortCategories(list: Category[]): Category[] {
  return [...list].sort((a, b) => {
    const sa = typeof a.sortOrder === "number" ? a.sortOrder : Number.MAX_SAFE_INTEGER;
    const sb = typeof b.sortOrder === "number" ? b.sortOrder : Number.MAX_SAFE_INTEGER;
    if (sa !== sb) return sa - sb;
    const ia = CATEGORY_ORDER.get(a.slug) ?? Number.MAX_SAFE_INTEGER;
    const ib = CATEGORY_ORDER.get(b.slug) ?? Number.MAX_SAFE_INTEGER;
    if (ia !== ib) return ia - ib;
    return a.name.localeCompare(b.name);
  });
}

export function sortProductsByOrder(list: Product[]): Product[] {
  return [...list].sort((a, b) => {
    const sa = typeof a.sortOrder === "number" ? a.sortOrder : Number.MAX_SAFE_INTEGER;
    const sb = typeof b.sortOrder === "number" ? b.sortOrder : Number.MAX_SAFE_INTEGER;
    if (sa !== sb) return sa - sb;
    return 0;
  });
}

export function extractYouTubeVideoId(raw: string | undefined): string | null {
  const s = String(raw || "").trim();
  if (!s) return null;
  try {
    const u = new URL(s);
    const host = u.hostname.replace(/^www\./, "").toLowerCase();
    let candidate = "";
    if (host === "youtu.be") {
      candidate = u.pathname.slice(1).split("/")[0] || "";
    } else if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      if (u.pathname === "/watch") {
        candidate = u.searchParams.get("v") || "";
      } else if (u.pathname.startsWith("/shorts/") || u.pathname.startsWith("/embed/")) {
        candidate = u.pathname.split("/")[2] || "";
      }
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

export function slugify(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isValidDocId(raw: string): boolean {
  const s = String(raw || "").trim();
  return (
    s.length > 0 &&
    s.length <= 128 &&
    !s.includes("/") &&
    !s.includes("..") &&
    s !== "."
  );
}

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 14 && digits.startsWith("0091")) {
    return digits.slice(4);
  }
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith("0")) {
    return digits.slice(1);
  }
  return digits;
}

export function formatWhatsappNumber(raw: string | undefined, fallback: string): string {
  const digits = (raw || "").replace(/\D/g, "");
  if (!digits) return fallback.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function sanitizeSafeUrl(raw: unknown, fallback = ""): string {
  const s = String(raw || "").trim();
  if (!s) return "";
  if (s.startsWith("/") && !s.startsWith("//")) return s;
  if (/^https?:\/\//i.test(s)) return s;
  return fallback;
}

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

export function checkPincodeServiceability(
  pincode: string,
  options?: { tnShippingFee?: number; southIndiaShippingFee?: number }
): PincodeEstimate {
  const tnFee =
    typeof options?.tnShippingFee === "number" && options.tnShippingFee >= 0
      ? options.tnShippingFee
      : 120;
  const southFee =
    typeof options?.southIndiaShippingFee === "number" && options.southIndiaShippingFee >= 0
      ? options.southIndiaShippingFee
      : 180;
  const clean = pincode.trim();
  if (!/^\d{6}$/.test(clean)) {
    return {
      valid: false,
      serviceable: false,
      zoneLabel: "Enter a valid 6-digit Indian pincode",
      etaDays: "—",
      baseShipping: tnFee,
    };
  }
  // Tamil Nadu & Puducherry (60xxxx - 64xxxx)
  if (/^6[0-4]/.test(clean)) {
    return {
      valid: true,
      serviceable: true,
      zoneLabel: "Tamil Nadu / Puducherry Express Parcel Hub",
      etaDays: "1–3 business days",
      baseShipping: tnFee,
    };
  }
  // Neighbouring South India states (5xxxx, 67-69xxxx)
  if (/^(5[0-9]|6[7-9])/.test(clean)) {
    return {
      valid: true,
      serviceable: true,
      zoneLabel: "South India Authorized Road Carrier",
      etaDays: "3–5 business days",
      baseShipping: southFee,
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

export function isProductEligibleForCoupon(
  product: { id?: string; categorySlug?: string },
  coupon: CouponRecord | undefined
): boolean {
  if (!coupon) return false;
  const prodIds = coupon.applicableProductIds ?? [];
  const catSlugs = coupon.applicableCategorySlugs ?? [];
  if (prodIds.length === 0 && catSlugs.length === 0) return true;
  if (product.id && prodIds.includes(product.id)) return true;
  if (product.categorySlug && catSlugs.includes(product.categorySlug)) return true;
  return false;
}

export function isCouponRedeemableNow(coupon: CouponRecord | undefined): boolean {
  if (!coupon || coupon.status !== "Active") return false;
  if (coupon.maxUses && coupon.maxUses > 0 && coupon.uses >= coupon.maxUses) {
    return false;
  }
  if (coupon.expiresAt) {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (todayIso > coupon.expiresAt) return false;
  }
  return true;
}

export function computeCouponDiscount(
  entries: { product: { id?: string; categorySlug?: string }; lineSubtotal: number }[],
  coupon: CouponRecord | undefined
): { discount: number; eligibleSubtotal: number } {
  if (!isCouponRedeemableNow(coupon) || !coupon) {
    return { discount: 0, eligibleSubtotal: 0 };
  }
  const eligibleSubtotal = entries.reduce(
    (sum, e) => (isProductEligibleForCoupon(e.product, coupon) ? sum + e.lineSubtotal : sum),
    0
  );
  if (eligibleSubtotal <= 0 || eligibleSubtotal < coupon.minOrder) {
    return { discount: 0, eligibleSubtotal };
  }
  const rawDiscount =
    coupon.discountType === "percent"
      ? Math.round((eligibleSubtotal * coupon.value) / 100)
      : coupon.value;
  return {
    discount: Math.min(eligibleSubtotal, Math.max(0, rawDiscount)),
    eligibleSubtotal,
  };
}

export function calculateCartTotals(
  entries: { product: Product; quantity: number }[],
  coupon: CouponRecord | undefined,
  options?: {
    isPickup?: boolean;
    baseShipping?: number;
    freeShippingThreshold?: number;
    gstRatePercent?: number;
  }
) {
  const lineEntries = entries.map((e) => ({
    product: e.product,
    lineSubtotal: getEffectiveUnitPrice(e.product, e.quantity) * e.quantity,
  }));
  const subtotal = lineEntries.reduce((sum, e) => sum + e.lineSubtotal, 0);
  const mrpTotal = entries.reduce((sum, e) => sum + e.product.mrp * e.quantity, 0);
  const tierSavings = entries.reduce(
    (sum, e) =>
      sum + Math.max(0, e.product.price - getEffectiveUnitPrice(e.product, e.quantity)) * e.quantity,
    0
  );

  const { discount } = computeCouponDiscount(lineEntries, coupon);

  const taxable = Math.max(0, subtotal - discount);
  const gstRate =
    typeof options?.gstRatePercent === "number" && options.gstRatePercent >= 0
      ? options.gstRatePercent / 100
      : 0.18;
  const gst = Math.round(taxable * gstRate);
  const baseShipping = options?.baseShipping ?? 120;
  const freeThreshold =
    typeof options?.freeShippingThreshold === "number" && options.freeShippingThreshold >= 0
      ? options.freeShippingThreshold
      : 2000;
  const shipping =
    options?.isPickup || subtotal === 0 || subtotal >= freeThreshold ? 0 : baseShipping;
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
