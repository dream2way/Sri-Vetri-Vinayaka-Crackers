import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser } from "@/lib/auth";
import { serializeCategory } from "@/lib/serializers";
import { isValidDocId, slugify, sortCategories } from "@/lib/utils";
import type { Category } from "@/data/store";

export async function GET() {
  try {
    await ensureDatabaseSeeded();
    const db = getDb();
    const snap = await db.collection(COLLECTIONS.categories).get();
    const categories = sortCategories(
      snap.docs.map((d) =>
        serializeCategory({ slug: d.id, ...(d.data() as Partial<Category>) })
      )
    );
    return NextResponse.json({ categories });
  } catch (err) {
    console.error("List categories error:", err);
    return NextResponse.json(
      { error: "Failed to load categories" },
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
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }
    const name = String(body.name || "").trim();
    const slug = slugify(String(body.slug || name));

    if (!name || !slug || !isValidDocId(slug)) {
      return NextResponse.json(
        { error: "Category name and valid URL slug are required" },
        { status: 400 }
      );
    }

    const productCount =
      body.productCount === undefined ? 0 : Number(body.productCount);
    const startingPrice =
      body.startingPrice === undefined ? 99 : Number(body.startingPrice);
    if (
      !Number.isFinite(productCount) ||
      productCount < 0 ||
      !Number.isFinite(startingPrice) ||
      startingPrice <= 0
    ) {
      return NextResponse.json(
        { error: "Starting price must be > 0 and product count >= 0" },
        { status: 400 }
      );
    }

    const data: Category = {
      slug: slug as Category["slug"],
      name,
      shortName: String(body.shortName || name).trim(),
      ctaLabel: String(body.ctaLabel || `Explore ${name}`).trim(),
      description: String(
        body.description || `${name} fireworks collection`
      ).trim(),
      productCount: Math.floor(productCount),
      startingPrice,
      accentBg: String(body.accentBg || "bg-[#FEF3C7]"),
      accentBadge: String(
        body.accentBadge || "bg-[#FEF3C7] text-[#92400E]"
      ),
    };

    const ref = db.collection(COLLECTIONS.categories).doc(slug);
    const existing = await ref.get();
    if (body.isNew === true && existing.exists) {
      return NextResponse.json(
        { error: `A category with slug "${slug}" already exists.` },
        { status: 409 }
      );
    }
    await ref.set(data);

    if (existing.exists) {
      const attached = await db
        .collection(COLLECTIONS.products)
        .where("categorySlug", "==", slug)
        .get();
      if (!attached.empty) {
        const batch = db.batch();
        for (const doc of attached.docs) {
          if (doc.data().categoryName !== data.name) {
            batch.update(doc.ref, { categoryName: data.name });
          }
        }
        await batch.commit();
      }
    }

    await logAdminActivity({
      title: `${existing.exists ? "Updated" : "Created"} category "${data.name}"`,
      by: session.name,
      dotColor: "bg-[#D97706]",
    });

    return NextResponse.json({ category: serializeCategory(data) });
  } catch (err) {
    console.error("Save category error:", err);
    return NextResponse.json(
      { error: "Failed to save category" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Admin authorization required" },
        { status: 403 }
      );
    }
    const { searchParams } = new URL(request.url);
    const slug = (searchParams.get("slug") || "").trim();
    if (!slug || !isValidDocId(slug)) {
      return NextResponse.json(
        { error: "Valid category slug required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const catRef = db.collection(COLLECTIONS.categories).doc(slug);
    const catSnap = await catRef.get();
    if (!catSnap.exists) {
      return NextResponse.json(
        { error: "Category not found" },
        { status: 404 }
      );
    }

    const attachedSnap = await db
      .collection(COLLECTIONS.products)
      .where("categorySlug", "==", slug)
      .get();
    if (!attachedSnap.empty) {
      return NextResponse.json(
        {
          error: `Cannot delete: ${attachedSnap.size} products still belong to this category.`,
        },
        { status: 409 }
      );
    }

    await catRef.delete();
    await logAdminActivity({
      title: `Deleted category "${String(catSnap.data()?.name || slug)}"`,
      by: session.name,
      dotColor: "bg-[#991B1B]",
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete category error:", err);
    return NextResponse.json(
      { error: "Failed to delete category" },
      { status: 500 }
    );
  }
}
