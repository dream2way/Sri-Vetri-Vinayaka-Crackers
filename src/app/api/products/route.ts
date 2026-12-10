import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser } from "@/lib/auth";
import { serializeProduct, type DbProduct } from "@/lib/serializers";
import { sanitizeSafeUrl, slugify } from "@/lib/utils";
import type { CategorySlug, Product } from "@/data/store";

export async function GET() {
  try {
    await ensureDatabaseSeeded();
    const db = getDb();
    const session = await getSessionUser();
    const isAdmin = session?.role === "ADMIN";
    const snap = await db.collection(COLLECTIONS.products).get();
    const products = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Partial<DbProduct>) }))
      .sort((a, b) => Number(a.createdAtMs || 0) - Number(b.createdAtMs || 0))
      .map((p) => serializeProduct(p))
      .filter((p) => isAdmin || p.status === "Published");
    return NextResponse.json({ products });
  } catch (err) {
    console.error("List products error:", err);
    return NextResponse.json(
      { error: "Failed to load products" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Admin authorization required" },
        { status: 403 }
      );
    }

    const db = getDb();
    const p = await request.json();
    const id = String(p.id || `prod-${Date.now()}`);
    const name = String(p.name || "").trim();
    const sku = String(p.sku || "").trim();
    const slug = slugify(String(p.slug || name));

    if (!name || !sku || !slug) {
      return NextResponse.json(
        { error: "Product name, SKU, and URL slug are required." },
        { status: 400 }
      );
    }

    const [skuConflict, slugConflict] = await Promise.all([
      db.collection(COLLECTIONS.products).where("sku", "==", sku).get(),
      db.collection(COLLECTIONS.products).where("slug", "==", slug).get(),
    ]);

    const otherSku = skuConflict.docs.find((d) => d.id !== id);
    if (otherSku) {
      return NextResponse.json(
        {
          error: `SKU "${sku}" is already used by "${String(otherSku.data().name || "")}".`,
        },
        { status: 409 }
      );
    }
    const otherSlug = slugConflict.docs.find((d) => d.id !== id);
    if (otherSlug) {
      return NextResponse.json(
        {
          error: `URL slug "${slug}" is already used by "${String(otherSlug.data().name || "")}".`,
        },
        { status: 409 }
      );
    }

    const ref = db.collection(COLLECTIONS.products).doc(id);
    const existingSnap = await ref.get();
    const existing = existingSnap.exists
      ? (existingSnap.data() as DbProduct)
      : null;

    const mrp = Number(p.mrp);
    const price = Number(p.price);
    const stock = Number(p.stock);
    if (
      !Number.isFinite(mrp) ||
      mrp <= 0 ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(stock) ||
      stock < 0
    ) {
      return NextResponse.json(
        { error: "MRP and selling price must be > 0, and stock must be >= 0." },
        { status: 400 }
      );
    }

    const rawTiers = Array.isArray(p.bulkTiers) ? p.bulkTiers : [];
    const bulkTiers: Product["bulkTiers"] = [];
    for (const t of rawTiers) {
      const minQty = Number((t as { minQty?: unknown }).minQty);
      const unitPrice = Number((t as { unitPrice?: unknown }).unitPrice);
      const label = String((t as { label?: unknown }).label || "").trim();
      if (
        !Number.isFinite(minQty) ||
        minQty < 1 ||
        !Number.isFinite(unitPrice) ||
        unitPrice <= 0
      ) {
        return NextResponse.json(
          { error: "Bulk tier quantities must be >= 1 and unit prices > 0." },
          { status: 400 }
        );
      }
      bulkTiers.push({
        minQty: Math.floor(minQty),
        label: label || `${Math.floor(minQty)}+ Boxes`,
        unitPrice,
      });
    }

    const imageUrl = sanitizeSafeUrl(p.imageUrl, "");
    const galleryImages = Array.isArray(p.galleryImages)
      ? p.galleryImages
          .map((g: unknown) => sanitizeSafeUrl(g, ""))
          .filter(Boolean)
      : [];

    const saved: DbProduct = {
      id,
      slug,
      sku,
      name,
      shortDesc: String(p.shortDesc || p.overviewBody || "").slice(0, 140),
      categorySlug: String(p.categorySlug) as CategorySlug,
      categoryName: String(p.categoryName),
      manufacturer: String(p.manufacturer || "Sivakasi Fireworks"),
      mrp,
      price,
      stock,
      packContents: String(p.packContents || ""),
      burnDuration: String(p.burnDuration || ""),
      soundProfile: String(p.soundProfile || ""),
      recommendedAge: String(p.recommendedAge || ""),
      pesoCompliant: Boolean(p.pesoCompliant ?? true),
      greenCracker: Boolean(p.greenCracker ?? true),
      pesoBatchRef: String(p.pesoBatchRef || ""),
      safetyInstruction: String(p.safetyInstruction || ""),
      overviewTitle: String(p.overviewTitle || name),
      overviewBody: String(p.overviewBody || ""),
      featured: Boolean(p.featured),
      status: (p.status === "Draft" ? "Draft" : "Published") as
        | "Published"
        | "Draft",
      rating: existing?.rating ?? 4.8,
      reviewCount: existing?.reviewCount ?? 0,
      artVariant: String(p.artVariant || "gold") as Product["artVariant"],
      imageUrl,
      galleryImages,
      bulkTiers,
      specs: Array.isArray(p.specs) ? p.specs : [],
      reviews: existing?.reviews ?? [],
      createdAtMs: existing?.createdAtMs ?? Date.now(),
    };

    await ref.set(saved);

    await logAdminActivity({
      title: `${existing ? "Updated" : "Added"} "${saved.name}"`,
      by: session.name,
      dotColor: "bg-[#C8430A]",
    });

    return NextResponse.json({ product: serializeProduct(saved) });
  } catch (err) {
    console.error("Save product error:", err);
    return NextResponse.json(
      { error: "Failed to save product" },
      { status: 500 }
    );
  }
}
