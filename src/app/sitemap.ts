import type { MetadataRoute } from "next";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { PRODUCTS } from "@/data/store";
import type { DbProduct } from "@/lib/serializers";

export const dynamic = "force-dynamic";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://www.srivetrivinayakacrackers.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = [
    "",
    "/shop",
    "/categories",
    "/enquiry",
    "/about",
    "/contact",
    "/policies/shipping",
    "/policies/refund",
    "/policies/terms",
    "/policies/privacy",
  ];

  let productSlugs = PRODUCTS.filter((p) => p.status === "Published").map(
    (p) => p.slug
  );

  try {
    const snap = await getDb().collection(COLLECTIONS.products).get();
    if (!snap.empty) {
      productSlugs = snap.docs
        .map((d) => d.data() as Partial<DbProduct>)
        .filter((p) => p.status === "Published" && p.slug)
        .map((p) => String(p.slug));
    }
  } catch {
    // Fallback to static catalogue slugs if Firestore is unavailable
  }

  const now = new Date();
  return [
    ...staticRoutes.map((path) => ({
      url: `${SITE_URL}${path}`,
      lastModified: now,
      changeFrequency: (path === "" || path === "/shop"
        ? "daily"
        : "monthly") as "daily" | "monthly",
      priority: path === "" ? 1 : path === "/shop" ? 0.9 : 0.7,
    })),
    ...productSlugs.map((slug) => ({
      url: `${SITE_URL}/products/${slug}`,
      lastModified: now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
