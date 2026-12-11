import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { getSessionUser } from "@/lib/auth";
import { serializeCoupon } from "@/lib/serializers";
import { isValidDocId } from "@/lib/utils";
import type { CouponRecord } from "@/data/store";

export async function POST(request: Request) {
  try {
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
    const code = String(body.code || "")
      .trim()
      .toUpperCase();
    if (!code || /\s/.test(code) || !isValidDocId(code)) {
      return NextResponse.json(
        { error: "Valid coupon code without spaces is required" },
        { status: 400 }
      );
    }

    const ref = db.collection(COLLECTIONS.coupons).doc(code);
    const existing = await ref.get();
    if (existing.exists) {
      return NextResponse.json(
        { error: `Coupon code "${code}" already exists.` },
        { status: 409 }
      );
    }

    const applicableProductIds = Array.isArray(body.applicableProductIds)
      ? body.applicableProductIds.map(String).filter(Boolean)
      : [];
    const applicableCategorySlugs = Array.isArray(body.applicableCategorySlugs)
      ? body.applicableCategorySlugs.map(String).filter(Boolean)
      : [];

    const discountType = body.discountType === "flat" ? "flat" : "percent";
    const value = Number(body.value);
    const minOrder = Number(body.minOrder ?? 0);
    if (!Number.isFinite(value) || value <= 0) {
      return NextResponse.json(
        { error: "Discount value must be greater than 0." },
        { status: 400 }
      );
    }
    if (discountType === "percent" && value > 100) {
      return NextResponse.json(
        { error: "Percentage discount cannot exceed 100%." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(minOrder) || minOrder < 0) {
      return NextResponse.json(
        { error: "Minimum order must be 0 or greater." },
        { status: 400 }
      );
    }

    const created: CouponRecord = {
      code,
      title: String(body.title || `${code} Festive Offer`),
      discountType,
      value,
      minOrder,
      status: "Active",
      uses: 0,
      applicableProductIds,
      applicableCategorySlugs,
    };

    await ref.set(created);
    await logAdminActivity({
      title: `Created coupon ${created.code}`,
      by: session.name,
      dotColor: "bg-[#15803D]",
    });

    return NextResponse.json({ coupon: serializeCoupon(created) });
  } catch (err) {
    console.error("Create coupon error:", err);
    return NextResponse.json(
      { error: "Failed to create coupon" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Admin authorization required" },
        { status: 403 }
      );
    }

    const db = getDb();
    const body = await request.json().catch(() => null);
    const code = String(body?.code || "")
      .trim()
      .toUpperCase();
    if (!code || !isValidDocId(code)) {
      return NextResponse.json(
        { error: "Valid coupon code is required" },
        { status: 400 }
      );
    }
    const ref = db.collection(COLLECTIONS.coupons).doc(code);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }

    const current = snap.data() as CouponRecord;
    const nextStatus = current.status === "Active" ? "Expired" : "Active";
    await ref.update({ status: nextStatus });

    return NextResponse.json({
      coupon: serializeCoupon({ ...current, status: nextStatus }),
    });
  } catch (err) {
    console.error("Toggle coupon error:", err);
    return NextResponse.json(
      { error: "Failed to toggle coupon" },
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
    const code = (searchParams.get("code") || "").trim().toUpperCase();
    if (!code || !isValidDocId(code)) {
      return NextResponse.json(
        { error: "Valid coupon code required" },
        { status: 400 }
      );
    }

    const db = getDb();
    const ref = db.collection(COLLECTIONS.coupons).doc(code);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Coupon not found" }, { status: 404 });
    }
    await ref.delete();
    await logAdminActivity({
      title: `Deleted coupon ${code}`,
      by: session.name,
      dotColor: "bg-[#991B1B]",
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete coupon error:", err);
    return NextResponse.json(
      { error: "Failed to delete coupon" },
      { status: 500 }
    );
  }
}
