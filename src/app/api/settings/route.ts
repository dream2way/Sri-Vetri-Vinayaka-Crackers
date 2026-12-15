import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { requireAdmin } from "@/lib/auth";
import { formatWhatsappNumber, sanitizeSafeUrl } from "@/lib/utils";
import { SHOWROOM } from "@/data/store";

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
    const patch: Record<string, unknown> = {};

    const requiredNonEmpty = new Set(["brandName", "shortName", "phone"]);

    const stringFields = [
      "brandName",
      "shortName",
      "address",
      "phone",
      "whatsappNumber",
      "email",
      "hours",
      "gstin",
      "pesoLicense",
      "specialOfferBadge",
      "specialOfferTitle",
      "specialOfferSubtitle",
      "specialOfferImageUrl",
      "specialOfferCtaText",
      "specialOfferCtaLink",
    ] as const;

    for (const field of stringFields) {
      if (body[field] !== undefined) {
        if (field === "specialOfferCtaLink") {
          patch[field] = sanitizeSafeUrl(body[field], "/shop") || "/shop";
        } else if (field === "specialOfferImageUrl") {
          patch[field] = sanitizeSafeUrl(body[field], "");
        } else if (field === "whatsappNumber") {
          const digits = String(body[field]).replace(/\D/g, "");
          if (digits.length < 10) {
            return NextResponse.json(
              { error: "WhatsApp number must contain at least 10 digits." },
              { status: 400 }
            );
          }
          patch[field] = formatWhatsappNumber(digits, SHOWROOM.whatsappNumber);
        } else {
          const val = String(body[field]).trim();
          if (requiredNonEmpty.has(field) && !val) {
            return NextResponse.json(
              { error: `${field} cannot be empty.` },
              { status: 400 }
            );
          }
          patch[field] = val;
        }
      }
    }
    if (body.specialOfferEnabled !== undefined) {
      patch.specialOfferEnabled = Boolean(body.specialOfferEnabled);
    }

    const numericRules: {
      key:
        | "minParcelOrder"
        | "freeShippingThreshold"
        | "gstRatePercent"
        | "tnShippingFee"
        | "southIndiaShippingFee";
      min: number;
      max: number;
      label: string;
    }[] = [
      { key: "minParcelOrder", min: 0, max: 100000, label: "Minimum parcel order" },
      { key: "freeShippingThreshold", min: 0, max: 500000, label: "Free shipping threshold" },
      { key: "gstRatePercent", min: 0, max: 28, label: "GST rate (%)" },
      { key: "tnShippingFee", min: 0, max: 10000, label: "Tamil Nadu shipping fee" },
      { key: "southIndiaShippingFee", min: 0, max: 10000, label: "South India shipping fee" },
    ];

    for (const rule of numericRules) {
      if (body[rule.key] !== undefined) {
        const val = Number(body[rule.key]);
        if (!Number.isFinite(val) || val < rule.min || val > rule.max) {
          return NextResponse.json(
            {
              error: `${rule.label} must be between ${rule.min} and ${rule.max}.`,
            },
            { status: 400 }
          );
        }
        patch[rule.key] = val;
      }
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json(
        { error: "No valid settings fields provided" },
        { status: 400 }
      );
    }

    const ref = db.collection(COLLECTIONS.settings).doc("main");
    await ref.update(patch);
    const updated = { ...SHOWROOM, ...(await ref.get()).data() };

    await logAdminActivity({
      title:
        body.specialOfferEnabled !== undefined && Object.keys(patch).length === 1
          ? `${patch.specialOfferEnabled ? "Enabled" : "Hidden"} Homepage Special Offer banner`
          : "Updated storefront & showroom settings",
      by: session.name,
      dotColor: "bg-[#D97706]",
    });

    return NextResponse.json({ showroom: updated });
  } catch (err) {
    console.error("Update showroom error:", err);
    return NextResponse.json(
      { error: "Failed to update settings" },
      { status: 500 }
    );
  }
}

export async function POST() {
  try {
    await ensureDatabaseSeeded();
    const db = getDb();
    const ref = db.collection(COLLECTIONS.settings).doc("main");
    await ref.update({ whatsappClicks: FieldValue.increment(1) });
    const snap = await ref.get();
    return NextResponse.json({
      whatsappClicks: Number(snap.data()?.whatsappClicks ?? 0),
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
