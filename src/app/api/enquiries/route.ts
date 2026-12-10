import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { serializeEnquiry, type DbEnquiry } from "@/lib/serializers";
import { enforceRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const limited = await enforceRateLimit(request, "enquiries:create", {
      limit: 15,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    await ensureDatabaseSeeded();
    const db = getDb();
    const body = await request.json();
    const id = String(
      body.id || `SVV-ENQ-${crypto.randomInt(2050, 9999)}`
    );
    const date = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const created: DbEnquiry = {
      id,
      date,
      customerName: String(body.customerName || "Guest Customer"),
      phone: String(body.phone || ""),
      city: String(body.city || "Sivakasi"),
      channel: body.channel === "WhatsApp" ? "WhatsApp" : "Web Form",
      status: "New",
      itemsSummary: String(body.itemsSummary || "Bulk Selection"),
      itemNames: Array.isArray(body.itemNames)
        ? body.itemNames.map(String)
        : [],
      notes: String(body.notes || ""),
      staffNote: "",
      createdAtMs: Date.now(),
    };

    await db.collection(COLLECTIONS.enquiries).doc(id).set(created);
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
