import type {
  Product,
  OrderRecord,
  EnquiryRecord,
  Category,
  CouponRecord,
  CategorySlug,
} from "@/data/store";

export interface DbUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  city: string;
  passwordHash: string;
  role: "CUSTOMER" | "ADMIN";
  staffRole?: "Owner" | "Manager" | "Dispatch Desk" | "Support Staff";
  active?: boolean;
  tokenVersion?: number;
  whatsappConsent: boolean;
  offerAlerts: boolean;
  joinedDate: string;
  createdAtMs: number;
  addresses: {
    id: string;
    label: string;
    name: string;
    line: string;
    city: string;
    pincode: string;
    phone: string;
    isDefault: boolean;
  }[];
  savedLists: {
    id: string;
    name: string;
    date: string;
    productIds: string[];
  }[];
}

export interface DbOrder extends OrderRecord {
  userId: string | null;
  razorpaySignature?: string | null;
  couponCode?: string | null;
  stockDeducted?: boolean;
  createdAtMs: number;
}

export interface DbProduct extends Product {
  createdAtMs: number;
}

export interface DbEnquiry extends EnquiryRecord {
  createdAtMs: number;
}

export function serializeProduct(p: Partial<DbProduct> & { id: string }): Product {
  return {
    id: p.id,
    slug: String(p.slug || ""),
    sku: String(p.sku || ""),
    name: String(p.name || ""),
    shortDesc: String(p.shortDesc || ""),
    categorySlug: (p.categorySlug || "sparklers") as CategorySlug,
    categoryName: String(p.categoryName || ""),
    manufacturer: String(p.manufacturer || "Sivakasi Fireworks"),
    mrp: Number(p.mrp || 0),
    price: Number(p.price || 0),
    stock: Number(p.stock || 0),
    packContents: String(p.packContents || ""),
    burnDuration: String(p.burnDuration || ""),
    soundProfile: String(p.soundProfile || ""),
    recommendedAge: String(p.recommendedAge || ""),
    pesoCompliant: Boolean(p.pesoCompliant ?? true),
    greenCracker: Boolean(p.greenCracker ?? true),
    pesoBatchRef: String(p.pesoBatchRef || ""),
    safetyInstruction: String(p.safetyInstruction || ""),
    overviewTitle: String(p.overviewTitle || ""),
    overviewBody: String(p.overviewBody || ""),
    featured: Boolean(p.featured),
    status: (p.status === "Draft" || p.status === "Internal" ? p.status : "Published") as
      | "Published"
      | "Draft"
      | "Internal",
    rating: Number(p.rating ?? 4.8),
    reviewCount: Number(p.reviewCount ?? 0),
    artVariant: (p.artVariant || "gold") as Product["artVariant"],
    imageUrl: p.imageUrl || undefined,
    galleryImages: Array.isArray(p.galleryImages) ? p.galleryImages : [],
    subCategory: p.subCategory ? String(p.subCategory) : undefined,
    videoUrl: p.videoUrl ? String(p.videoUrl) : undefined,
    highlightBadge: p.highlightBadge ? String(p.highlightBadge) : undefined,
    sortOrder:
      p.sortOrder !== undefined && Number.isFinite(Number(p.sortOrder))
        ? Number(p.sortOrder)
        : undefined,
    bulkTiers: Array.isArray(p.bulkTiers) ? p.bulkTiers : [],
    specs: Array.isArray(p.specs) ? p.specs : [],
    reviews: Array.isArray(p.reviews) ? p.reviews : [],
  };
}

export function serializeOrder(o: Partial<DbOrder> & { id: string }): OrderRecord {
  return {
    id: o.id,
    userId: o.userId ?? null,
    date: String(o.date || ""),
    customerName: String(o.customerName || ""),
    customerEmail: String(o.customerEmail || ""),
    customerPhone: String(o.customerPhone || ""),
    city: String(o.city || ""),
    address: String(o.address || ""),
    pincode: String(o.pincode || ""),
    paymentMethod: (o.paymentMethod || "UPI") as OrderRecord["paymentMethod"],
    paymentStatus: (o.paymentStatus || "Awaiting Gateway") as OrderRecord["paymentStatus"],
    paidAmount:
      o.paidAmount !== undefined && Number.isFinite(Number(o.paidAmount))
        ? Number(o.paidAmount)
        : o.paymentStatus === "Paid"
          ? Number(o.total || 0)
          : 0,
    status: (o.status || "Pending") as OrderRecord["status"],
    cancellationReason: o.cancellationReason || undefined,
    trackingNumber: o.trackingNumber || undefined,
    deliverySlot: o.deliverySlot || undefined,
    razorpayOrderId: o.razorpayOrderId || undefined,
    razorpayPaymentId: o.razorpayPaymentId || undefined,
    gatewayMode: o.gatewayMode || undefined,
    items: Array.isArray(o.items) ? o.items : [],
    subtotal: Number(o.subtotal || 0),
    discount: Number(o.discount || 0),
    gst: Number(o.gst || 0),
    shipping: Number(o.shipping || 0),
    total: Number(o.total || 0),
    createdAtMs: o.createdAtMs ? Number(o.createdAtMs) : undefined,
  };
}

export function serializeEnquiry(e: Partial<DbEnquiry> & { id: string }): EnquiryRecord {
  return {
    id: e.id,
    date: String(e.date || ""),
    customerName: String(e.customerName || ""),
    phone: String(e.phone || ""),
    city: String(e.city || ""),
    channel: (e.channel === "WhatsApp" ? "WhatsApp" : "Web Form") as EnquiryRecord["channel"],
    status: (e.status || "New") as EnquiryRecord["status"],
    itemsSummary: String(e.itemsSummary || ""),
    itemNames: Array.isArray(e.itemNames) ? e.itemNames : [],
    notes: String(e.notes || ""),
    staffNote: e.staffNote || undefined,
    createdAtMs: e.createdAtMs ? Number(e.createdAtMs) : undefined,
  };
}

export function serializeCategory(
  c: Omit<Partial<Category>, "slug"> & { slug: string }
): Category {
  return {
    slug: c.slug as CategorySlug,
    name: String(c.name || ""),
    shortName: String(c.shortName || ""),
    ctaLabel: String(c.ctaLabel || ""),
    description: String(c.description || ""),
    productCount: Number(c.productCount || 0),
    startingPrice: Number(c.startingPrice || 0),
    accentBg: String(c.accentBg || "bg-[#FEF3C7]"),
    accentBadge: String(c.accentBadge || "bg-[#FEF3C7] text-[#92400E]"),
    imageUrl: c.imageUrl ? String(c.imageUrl) : undefined,
    sortOrder:
      c.sortOrder !== undefined && Number.isFinite(Number(c.sortOrder))
        ? Number(c.sortOrder)
        : undefined,
    active: c.active !== false,
  };
}

export function serializeCoupon(c: Partial<CouponRecord> & { code: string }): CouponRecord {
  return {
    code: c.code,
    title: String(c.title || ""),
    discountType: c.discountType === "flat" ? "flat" : "percent",
    value: Number(c.value || 0),
    minOrder: Number(c.minOrder || 0),
    status: (c.status || "Active") as CouponRecord["status"],
    uses: Number(c.uses || 0),
    maxUses:
      c.maxUses !== undefined && c.maxUses !== null && Number(c.maxUses) > 0
        ? Number(c.maxUses)
        : null,
    expiresAt: c.expiresAt ? String(c.expiresAt) : null,
    applicableProductIds: Array.isArray(c.applicableProductIds)
      ? c.applicableProductIds.map(String)
      : [],
    applicableCategorySlugs: Array.isArray(c.applicableCategorySlugs)
      ? c.applicableCategorySlugs.map(String)
      : [],
  };
}
