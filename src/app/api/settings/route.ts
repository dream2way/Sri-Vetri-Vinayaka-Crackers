import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser } from "@/lib/auth";
import { formatWhatsappNumber, sanitizeSafeUrl } from "@/lib/utils";
import { SHOWROOM } from "@/data/store";

export async function PATCH(request: Request) {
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
    const patch: Record<string, unknown> = {};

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
          patch[field] = formatWhatsappNumber(
            String(body[field]),
            SHOWROOM.whatsappNumber
          );
        } else {
          patch[field] = String(body[field]);
        }
      }
    }
    if (body.specialOfferEnabled !== undefined) {
      patch.specialOfferEnabled = Boolean(body.specialOfferEnabled);
    }

    if (Object.keys(patch).length === 0) {
      return NextResponse.json(
        { error: "No valid settings fields provided" },
        { status: 400 }
      );
    }

    const ref = db.collection(COLLECTIONS.settings).doc("main");
    await ref.update(patch);
    const updated = (await ref.get()).data();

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
