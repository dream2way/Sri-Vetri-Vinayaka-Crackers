import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { requireAdmin } from "@/lib/auth";
import type { DbProduct } from "@/lib/serializers";
import { enforceRateLimit } from "@/lib/rate-limit";
import { isValidDocId } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const limited = await enforceRateLimit(request, "reviews:create", {
      limit: 15,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    await ensureDatabaseSeeded();
    const db = getDb();
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }
    const productId = String(body.productId || "").trim();
    const author = String(body.author || "").trim() || "Verified Buyer";
    const city = String(body.city || "").trim() || "Tamil Nadu";
    const rawRating =
      body.rating === undefined || body.rating === null ? 5 : Number(body.rating);
    if (!Number.isFinite(rawRating) || rawRating < 1 || rawRating > 5) {
      return NextResponse.json(
        { error: "Rating must be a number between 1 and 5" },
        { status: 400 }
      );
    }
    const rating = Math.round(rawRating);
    const comment = String(body.comment || "").trim();

    if (!productId || !isValidDocId(productId) || !comment) {
      return NextResponse.json(
        { error: "Valid product ID and comment are required" },
        { status: 400 }
      );
    }

    const date = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const review = {
      id: `rev-${crypto.randomUUID().slice(0, 8)}`,
      author,
      city,
      rating,
      date,
      comment,
      verified: true,
    };

    const productRef = db.collection(COLLECTIONS.products).doc(productId);
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(productRef);
      if (!snap.exists) return null;

      const product = snap.data() as DbProduct;
      if (product.status === "Draft") {
        throw new Error("Draft products cannot be reviewed");
      }
      const prevCount = Number(product.reviewCount || 0);
      const prevRating = Number(product.rating || 4.8);
      const nextCount = prevCount + 1;
      const nextRating = Number(
        ((prevRating * prevCount + rating) / nextCount).toFixed(1)
      );
      const existingReviews = Array.isArray(product.reviews)
        ? product.reviews
        : [];

      tx.update(productRef, {
        reviews: [review, ...existingReviews],
        reviewCount: nextCount,
        rating: nextRating,
      });

      return { review, rating: nextRating, reviewCount: nextCount };
    });

    if (!result) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof Error && err.message === "Draft products cannot be reviewed") {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Create review error:", err);
    return NextResponse.json(
      { error: "Failed to submit review" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner", "Manager", "Support Staff"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;

    const { searchParams } = new URL(request.url);
    const productId = (searchParams.get("productId") || "").trim();
    const reviewId = (searchParams.get("reviewId") || "").trim();
    if (!productId || !reviewId || !isValidDocId(productId)) {
      return NextResponse.json(
        { error: "Valid productId and reviewId are required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const productRef = db.collection(COLLECTIONS.products).doc(productId);
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(productRef);
      if (!snap.exists) return null;
      const product = snap.data() as DbProduct;
      const existing = Array.isArray(product.reviews) ? product.reviews : [];
      const nextReviews = existing.filter((r) => r.id !== reviewId);
      if (nextReviews.length === existing.length) {
        return { notFoundReview: true as const };
      }
      const nextCount = nextReviews.length;
      const nextRating =
        nextCount > 0
          ? Number(
              (
                nextReviews.reduce((s, r) => s + Number(r.rating || 5), 0) / nextCount
              ).toFixed(1)
            )
          : 4.8;
      tx.update(productRef, {
        reviews: nextReviews,
        reviewCount: nextCount,
        rating: nextRating,
      });
      return {
        notFoundReview: false as const,
        productName: product.name,
        rating: nextRating,
        reviewCount: nextCount,
      };
    });

    if (!result) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    if (result.notFoundReview) {
      return NextResponse.json({ error: "Review not found" }, { status: 404 });
    }

    await logAdminActivity({
      title: `Removed review on "${result.productName}"`,
      by: session.name,
      dotColor: "bg-[#991B1B]",
    });

    return NextResponse.json({
      ok: true,
      rating: result.rating,
      reviewCount: result.reviewCount,
    });
  } catch (err) {
    console.error("Delete review error:", err);
    return NextResponse.json(
      { error: "Failed to remove review" },
      { status: 500 }
    );
  }
}
