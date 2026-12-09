import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const body = await request.json();
    const productId = String(body.productId || "");
    const author = String(body.author || "Verified Buyer").trim();
    const city = String(body.city || "Tamil Nadu").trim();
    const rating = Math.min(5, Math.max(1, Number(body.rating || 5)));
    const comment = String(body.comment || "").trim();

    if (!productId || !comment) {
      return NextResponse.json({ error: "Product and comment are required" }, { status: 400 });
    }

    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const date = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const review = await prisma.productReview.create({
      data: { productId, author, city, rating, date, comment, verified: true },
    });

    const nextCount = product.reviewCount + 1;
    const nextRating = Number(
      ((product.rating * product.reviewCount + rating) / nextCount).toFixed(1)
    );

    await prisma.product.update({
      where: { id: productId },
      data: { reviewCount: nextCount, rating: nextRating },
    });

    return NextResponse.json({ review, rating: nextRating, reviewCount: nextCount });
  } catch (err) {
    console.error("Create review error:", err);
    return NextResponse.json({ error: "Failed to submit review" }, { status: 500 });
  }
}
