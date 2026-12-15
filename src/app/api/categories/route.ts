import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { requireAdmin } from "@/lib/auth";
import { serializeCategory } from "@/lib/serializers";
import { isValidDocId, sanitizeSafeUrl, slugify, sortCategories } from "@/lib/utils";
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
    const auth = await requireAdmin(["Owner", "Manager"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;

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

    const startingPrice =
      body.startingPrice === undefined ? 99 : Number(body.startingPrice);
    if (!Number.isFinite(startingPrice) || startingPrice <= 0) {
      return NextResponse.json(
        { error: "Starting price must be > 0" },
        { status: 400 }
      );
    }

    const ref = db.collection(COLLECTIONS.categories).doc(slug);
    const existing = await ref.get();
    if (body.isNew === true && existing.exists) {
      return NextResponse.json(
        { error: `A category with slug "${slug}" already exists.` },
        { status: 409 }
      );
    }

    const attached = existing.exists
      ? await db
          .collection(COLLECTIONS.products)
          .where("categorySlug", "==", slug)
          .get()
      : null;
    const publishedCount = attached
      ? attached.docs.filter((d) => d.data().status === "Published").length
      : 0;

    const existingData = existing.exists ? (existing.data() as Partial<Category>) : null;
    const sortOrder =
      body.sortOrder !== undefined && Number.isFinite(Number(body.sortOrder))
        ? Number(body.sortOrder)
        : existingData?.sortOrder;

    const data: Category = {
      slug: slug as Category["slug"],
      name,
      shortName: String(body.shortName || name).trim(),
      ctaLabel: String(body.ctaLabel || `Explore ${name}`).trim(),
      description: String(
        body.description || `${name} fireworks collection`
      ).trim(),
      productCount: publishedCount,
      startingPrice,
      accentBg: String(body.accentBg || "bg-[#FEF3C7]"),
      accentBadge: String(
        body.accentBadge || "bg-[#FEF3C7] text-[#92400E]"
      ),
      imageUrl: sanitizeSafeUrl(body.imageUrl, "") || undefined,
      sortOrder,
      active: body.active !== undefined ? Boolean(body.active) : existingData?.active !== false,
    };

    await ref.set(data);

    if (attached && !attached.empty) {
      const batch = db.batch();
      let hasUpdates = false;
      for (const doc of attached.docs) {
        if (doc.data().categoryName !== data.name) {
          batch.update(doc.ref, { categoryName: data.name });
          hasUpdates = true;
        }
      }
      if (hasUpdates) {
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
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner", "Manager"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;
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

export async function PATCH(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner", "Manager"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const db = getDb();
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }

    if (Array.isArray(body.order)) {
      const slugs = body.order
        .map((s: unknown) => String(s).trim())
        .filter(isValidDocId);
      if (slugs.length === 0) {
        return NextResponse.json({ error: "Valid category order required" }, { status: 400 });
      }
      const snaps = await Promise.all(
        slugs.map((s: string) => db.collection(COLLECTIONS.categories).doc(s).get())
      );
      const batch = db.batch();
      let updated = 0;
      snaps.forEach((snap, idx) => {
        if (snap.exists) {
          batch.update(snap.ref, { sortOrder: idx });
          updated += 1;
        }
      });
      if (updated > 0) {
        await batch.commit();
        await logAdminActivity({
          title: `Reordered ${updated} categories`,
          by: session.name,
          dotColor: "bg-[#D97706]",
        });
      }
      return NextResponse.json({ ok: true, updated });
    }

    const slug = String(body.slug || "").trim();
    if (!slug || !isValidDocId(slug) || body.active === undefined) {
      return NextResponse.json(
        { error: "Category slug and active flag are required" },
        { status: 400 }
      );
    }
    const ref = db.collection(COLLECTIONS.categories).doc(slug);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }
    const active = Boolean(body.active);
    await ref.update({ active });
    await logAdminActivity({
      title: `${active ? "Activated" : "Disabled"} category "${String(snap.data()?.name || slug)}"`,
      by: session.name,
      dotColor: "bg-[#D97706]",
    });
    return NextResponse.json({
      category: serializeCategory({
        slug,
        ...(snap.data() as Partial<Category>),
        active,
      }),
    });
  } catch (err) {
    console.error("Patch category error:", err);
    return NextResponse.json(
      { error: "Failed to update category" },
      { status: 500 }
    );
  }
}
