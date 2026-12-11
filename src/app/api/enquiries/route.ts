import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { serializeEnquiry, type DbEnquiry } from "@/lib/serializers";
import { enforceRateLimit } from "@/lib/rate-limit";
import { normalizeIndianPhone } from "@/lib/utils";

export async function POST(request: Request) {
  try {
    const limited = await enforceRateLimit(request, "enquiries:create", {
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
    const id = `SVV-ENQ-${crypto.randomInt(100000, 999999)}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const date = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const phoneStr = String(body.phone || "").trim();
    const phoneNormalized = normalizeIndianPhone(phoneStr);
    if (!phoneStr || phoneNormalized.length < 7) {
      return NextResponse.json(
        { error: "A valid phone or WhatsApp number is required" },
        { status: 400 }
      );
    }

    const customerName = String(body.customerName || "").trim() || "Guest Customer";
    const city = String(body.city || "").trim() || "Sivakasi";
    const itemsSummary = String(body.itemsSummary || "").trim() || "Bulk Selection";

    const created: DbEnquiry & { phoneNormalized?: string } = {
      id,
      date,
      customerName,
      phone: phoneStr,
      phoneNormalized,
      city,
      channel: body.channel === "WhatsApp" ? "WhatsApp" : "Web Form",
      status: "New",
      itemsSummary,
      itemNames: Array.isArray(body.itemNames)
        ? body.itemNames.map(String)
        : [],
      notes: String(body.notes || "").trim(),
      staffNote: "",
      createdAtMs: Date.now(),
    };

    await db.collection(COLLECTIONS.enquiries).doc(id).create(created);
    await logAdminActivity({
      title: `New Enquiry ${created.id} from ${created.customerName}`,
      by: created.channel,
      dotColor: "bg-[#D97706]",
    });

    return NextResponse.json({ enquiry: serializeEnquiry(created) });
  } catch (err) {
    console.error("Create enquiry error:", err);
    return NextResponse.json(
      { error: "Failed to submit enquiry" },
      { status: 500 }
    );
  }
}
