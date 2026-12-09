import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser } from "@/lib/auth";
import { serializeProduct } from "@/lib/serializers";

export async function GET() {
  await ensureDatabaseSeeded();
  const products = await prisma.product.findMany({
    include: { reviews: { orderBy: { createdAt: "desc" } } },
    orderBy: { createdAt: "asc" },
  });
  return NextResponse.json({ products: products.map(serializeProduct) });
}

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });
    }

    const p = await request.json();
    const id = String(p.id || `prod-${Date.now()}`);
    const name = String(p.name || "").trim();
    const sku = String(p.sku || "").trim();
    const slug = String(
      p.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    ).trim();

    if (!name || !sku || !slug) {
      return NextResponse.json(
        { error: "Product name, SKU, and URL slug are required." },
        { status: 400 }
      );
    }

    // Check uniqueness conflicts against other records
    const conflict = await prisma.product.findFirst({
      where: {
        id: { not: id },
        OR: [{ sku }, { slug }],
      },
    });
    if (conflict) {
      return NextResponse.json(
        {
          error:
            conflict.sku === sku
              ? `SKU "${sku}" is already used by "${conflict.name}".`
              : `URL slug "${slug}" is already used by "${conflict.name}".`,
        },
        { status: 409 }
      );
    }

    const data = {
      slug,
      sku,
      name,
      shortDesc: String(p.shortDesc || p.overviewBody || "").slice(0, 140),
      categorySlug: String(p.categorySlug),
      categoryName: String(p.categoryName),
      manufacturer: String(p.manufacturer || "Sivakasi Fireworks"),
      mrp: Number(p.mrp),
      price: Number(p.price),
      stock: Number(p.stock),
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
      status: String(p.status || "Published"),
      artVariant: String(p.artVariant || "gold"),
      imageUrl: String(p.imageUrl || ""),
      galleryJson: JSON.stringify(Array.isArray(p.galleryImages) ? p.galleryImages : []),
      bulkTiersJson: JSON.stringify(p.bulkTiers ?? []),
      specsJson: JSON.stringify(p.specs ?? []),
    };

    const existing = await prisma.product.findUnique({ where: { id } });
    const saved = await prisma.product.upsert({
      where: { id },
      update: data,
      create: { id, ...data },
      include: { reviews: true },
    });

    await prisma.adminActivity.create({
      data: {
        title: `${existing ? "Updated" : "Added"} "${saved.name}"`,
        by: session.name,
        time: "Just now",
        dotColor: "bg-[#C8430A]",
      },
    });

    return NextResponse.json({ product: serializeProduct(saved) });
  } catch (err) {
    console.error("Save product error:", err);
    return NextResponse.json({ error: "Failed to save product" }, { status: 500 });
  }
}
