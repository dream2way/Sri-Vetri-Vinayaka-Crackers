import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser } from "@/lib/auth";
import { serializeCategory } from "@/lib/serializers";

export async function GET() {
  await ensureDatabaseSeeded();
  const categories = await prisma.category.findMany();
  return NextResponse.json({ categories: categories.map(serializeCategory) });
}

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });
    }

    const body = await request.json();
    const name = String(body.name || "").trim();
    const slug = String(
      body.slug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    ).trim();

    if (!name || !slug) {
      return NextResponse.json({ error: "Category name and slug are required" }, { status: 400 });
    }

    const data = {
      name,
      shortName: String(body.shortName || name).trim(),
      ctaLabel: String(body.ctaLabel || `Explore ${name}`).trim(),
      description: String(body.description || `${name} fireworks collection`).trim(),
      productCount: Number(body.productCount || 0),
      startingPrice: Number(body.startingPrice || 99),
      accentBg: String(body.accentBg || "bg-[#FEF3C7]"),
      accentBadge: String(body.accentBadge || "bg-[#FEF3C7] text-[#92400E]"),
    };

    const existing = await prisma.category.findUnique({ where: { slug } });
    const saved = await prisma.category.upsert({
      where: { slug },
      update: data,
      create: { slug, ...data },
    });

    await prisma.adminActivity.create({
      data: {
        title: `${existing ? "Updated" : "Created"} category "${saved.name}"`,
        by: session.name,
        time: "Just now",
        dotColor: "bg-[#D97706]",
      },
    });

    return NextResponse.json({ category: serializeCategory(saved) });
  } catch (err) {
    console.error("Save category error:", err);
    return NextResponse.json({ error: "Failed to save category" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });
    }
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug");
    if (!slug) {
      return NextResponse.json({ error: "Category slug required" }, { status: 400 });
    }

    const attachedCount = await prisma.product.count({ where: { categorySlug: slug } });
    if (attachedCount > 0) {
      return NextResponse.json(
        { error: `Cannot delete: ${attachedCount} products still belong to this category.` },
        { status: 409 }
      );
    }

    await prisma.category.delete({ where: { slug } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete category error:", err);
    return NextResponse.json({ error: "Failed to delete category" }, { status: 500 });
  }
}
