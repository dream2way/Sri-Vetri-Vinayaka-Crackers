import type {
  Product as PrismaProduct,
  ProductReview as PrismaReview,
  Order as PrismaOrder,
  OrderItem as PrismaOrderItem,
  Enquiry as PrismaEnquiry,
  Category as PrismaCategory,
  Coupon as PrismaCoupon,
} from "@/generated/prisma";
import type {
  Product,
  OrderRecord,
  EnquiryRecord,
  Category,
  CouponRecord,
  CategorySlug,
} from "@/data/store";

export function serializeProduct(
  p: PrismaProduct & { reviews?: PrismaReview[] }
): Product {
  return {
    id: p.id,
    slug: p.slug,
    sku: p.sku,
    name: p.name,
    shortDesc: p.shortDesc,
    categorySlug: p.categorySlug as CategorySlug,
    categoryName: p.categoryName,
    manufacturer: p.manufacturer,
    mrp: p.mrp,
    price: p.price,
    stock: p.stock,
    packContents: p.packContents,
    burnDuration: p.burnDuration,
    soundProfile: p.soundProfile,
    recommendedAge: p.recommendedAge,
    pesoCompliant: p.pesoCompliant,
    greenCracker: p.greenCracker,
    pesoBatchRef: p.pesoBatchRef,
    safetyInstruction: p.safetyInstruction,
    overviewTitle: p.overviewTitle,
    overviewBody: p.overviewBody,
    featured: p.featured,
    status: p.status as "Published" | "Draft",
    rating: p.rating,
    reviewCount: p.reviewCount,
    artVariant: p.artVariant as Product["artVariant"],
    imageUrl: p.imageUrl || undefined,
    galleryImages: JSON.parse(p.galleryJson || "[]"),
    bulkTiers: JSON.parse(p.bulkTiersJson || "[]"),
    specs: JSON.parse(p.specsJson || "[]"),
    reviews: (p.reviews ?? []).map((r) => ({
      id: r.id,
      author: r.author,
      city: r.city,
      rating: r.rating,
      date: r.date,
      comment: r.comment,
      verified: r.verified,
    })),
  };
}

export function serializeOrder(
  o: PrismaOrder & { items: PrismaOrderItem[] }
): OrderRecord {
  return {
    id: o.id,
    date: o.date,
    customerName: o.customerName,
    customerEmail: o.customerEmail,
    customerPhone: o.customerPhone,
    city: o.city,
    address: o.address,
    pincode: o.pincode,
    paymentMethod: o.paymentMethod as OrderRecord["paymentMethod"],
    paymentStatus: o.paymentStatus as OrderRecord["paymentStatus"],
    status: o.status as OrderRecord["status"],
    trackingNumber: o.trackingNumber ?? undefined,
    razorpayOrderId: o.razorpayOrderId ?? undefined,
    razorpayPaymentId: o.razorpayPaymentId ?? undefined,
    gatewayMode: o.gatewayMode ?? undefined,
    items: o.items.map((it) => ({
      sku: it.sku,
      name: it.name,
      category: it.category,
      qty: it.qty,
      unitPrice: it.unitPrice,
    })),
    subtotal: o.subtotal,
    discount: o.discount,
    gst: o.gst,
    shipping: o.shipping,
    total: o.total,
  };
}

export function serializeEnquiry(e: PrismaEnquiry): EnquiryRecord {
  return {
    id: e.id,
    date: e.date,
    customerName: e.customerName,
    phone: e.phone,
    city: e.city,
    channel: e.channel as EnquiryRecord["channel"],
    status: e.status as EnquiryRecord["status"],
    itemsSummary: e.itemsSummary,
    itemNames: JSON.parse(e.itemNamesJson || "[]"),
    notes: e.notes,
    staffNote: e.staffNote || undefined,
  };
}

export function serializeCategory(c: PrismaCategory): Category {
  return {
    slug: c.slug as CategorySlug,
    name: c.name,
    shortName: c.shortName,
    ctaLabel: c.ctaLabel,
    description: c.description,
    productCount: c.productCount,
    startingPrice: c.startingPrice,
    accentBg: c.accentBg,
    accentBadge: c.accentBadge,
  };
}

export function serializeCoupon(c: PrismaCoupon): CouponRecord {
  return {
    code: c.code,
    title: c.title,
    discountType: c.discountType as "percent" | "flat",
    value: c.value,
    minOrder: c.minOrder,
    status: c.status as "Active" | "Scheduled" | "Expired",
    uses: c.uses,
  };
}
