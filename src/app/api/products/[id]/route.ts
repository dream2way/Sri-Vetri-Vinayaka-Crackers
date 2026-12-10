import { NextResponse } from "next/server";
import {
  COLLECTIONS,
  getDb,
  logAdminActivity,
  syncCategoryMetrics,
} from "@/lib/firebase-admin";
import { getSessionUser } from "@/lib/auth";
import { isValidDocId } from "@/lib/utils";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Admin authorization required" },
        { status: 403 }
      );
    }
    const { id } = await params;
    if (!isValidDocId(id)) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }
    const db = getDb();
    const ref = db.collection(COLLECTIONS.products).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    const prev = snap.data() as { name?: string; categorySlug?: string };
    await ref.delete();
    if (prev.categorySlug) {
      await syncCategoryMetrics(prev.categorySlug);
    }
    await logAdminActivity({
      title: `Deleted product "${String(prev.name || id)}"`,
      by: session.name,
      dotColor: "bg-[#991B1B]",
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete product error:", err);
    return NextResponse.json(
      { error: "Failed to delete product" },
      { status: 500 }
    );
  }
}
