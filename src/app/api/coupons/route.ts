import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { requireAdmin } from "@/lib/auth";
import { serializeCoupon } from "@/lib/serializers";
import { isValidDocId } from "@/lib/utils";
import type { CouponRecord } from "@/data/store";

const ALLOWED_COUPON_STATUSES = new Set<CouponRecord["status"]>([
  "Active",
  "Scheduled",
  "Expired",
]);

function parseCouponBody(body: Record<string, unknown>) {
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
    return { error: "Discount value must be greater than 0." as const };
  }
  if (discountType === "percent" && value > 100) {
    return { error: "Percentage discount cannot exceed 100%." as const };
  }
  if (!Number.isFinite(minOrder) || minOrder < 0) {
    return { error: "Minimum order must be 0 or greater." as const };
  }

  const rawMaxUses = body.maxUses;
  const maxUses =
    rawMaxUses === undefined || rawMaxUses === null || rawMaxUses === ""
      ? null
      : Number(rawMaxUses);
  if (maxUses !== null && (!Number.isInteger(maxUses) || maxUses < 1)) {
    return { error: "Max redemptions must be a whole number >= 1 or empty." as const };
  }

  const rawExpires = String(body.expiresAt || "").trim();
  if (rawExpires && !/^\d{4}-\d{2}-\d{2}$/.test(rawExpires)) {
    return { error: "Expiry date must use YYYY-MM-DD format." as const };
  }

  const status = ALLOWED_COUPON_STATUSES.has(body.status as CouponRecord["status"])
    ? (body.status as CouponRecord["status"])
    : "Active";

  return {
    discountType: discountType as "percent" | "flat",
    value,
    minOrder,
    maxUses,
    expiresAt: rawExpires || null,
    status,
    applicableProductIds,
    applicableCategorySlugs,
  };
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

    const parsed = parseCouponBody(body as Record<string, unknown>);
    if ("error" in parsed) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const created: CouponRecord = {
      code,
      title: String(body.title || `${code} Festive Offer`).trim(),
      discountType: parsed.discountType,
      value: parsed.value,
      minOrder: parsed.minOrder,
      status: parsed.status,
      uses: 0,
      maxUses: parsed.maxUses,
      expiresAt: parsed.expiresAt,
      applicableProductIds: parsed.applicableProductIds,
      applicableCategorySlugs: parsed.applicableCategorySlugs,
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

export async function PUT(request: Request) {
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
    const code = String(body.code || "")
      .trim()
      .toUpperCase();
    if (!code || /\s/.test(code) || !isValidDocId(code)) {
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

    const parsed = parseCouponBody(body as Record<string, unknown>);
    if ("error" in parsed) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }

    const prev = snap.data() as CouponRecord;
    const updated: CouponRecord = {
      code,
      title: String(body.title || prev.title || `${code} Festive Offer`).trim(),
      discountType: parsed.discountType,
      value: parsed.value,
      minOrder: parsed.minOrder,
      status: parsed.status,
      uses: Number(prev.uses || 0),
      maxUses: parsed.maxUses,
      expiresAt: parsed.expiresAt,
      applicableProductIds: parsed.applicableProductIds,
      applicableCategorySlugs: parsed.applicableCategorySlugs,
    };

    await ref.set(updated);
    await logAdminActivity({
      title: `Updated coupon ${updated.code} (${updated.status})`,
      by: session.name,
      dotColor: "bg-[#D97706]",
    });

    return NextResponse.json({ coupon: serializeCoupon(updated) });
  } catch (err) {
    console.error("Update coupon error:", err);
    return NextResponse.json(
      { error: "Failed to update coupon" },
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
    await logAdminActivity({
      title: `Marked coupon ${code} as ${nextStatus}`,
      by: session.name,
      dotColor: nextStatus === "Active" ? "bg-[#15803D]" : "bg-[#D97706]",
    });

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
    await ensureDatabaseSeeded();
    const auth = await requireAdmin(["Owner", "Manager"]);
    if (!auth.ok) return auth.response;
    const { session } = auth;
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
