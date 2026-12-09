import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { serializeEnquiry } from "@/lib/serializers";

export async function POST(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const body = await request.json();
    const id = String(body.id || `SVV-ENQ-${Math.floor(2050 + Math.random() * 900)}`);
    const date = new Date().toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });

    const created = await prisma.enquiry.create({
      data: {
        id,
        date,
        customerName: String(body.customerName || "Guest Customer"),
        phone: String(body.phone || "+91 98765 43210"),
        city: String(body.city || "Sivakasi"),
        channel: String(body.channel || "Web Form"),
        status: "New",
        itemsSummary: String(body.itemsSummary || "Bulk Selection"),
        itemNamesJson: JSON.stringify(Array.isArray(body.itemNames) ? body.itemNames : []),
        notes: String(body.notes || ""),
        staffNote: "",
      },
    });

    await prisma.adminActivity.create({
      data: {
        title: `New Enquiry ${created.id} from ${created.customerName}`,
        by: created.channel,
        time: "Just now",
        dotColor: "bg-[#D97706]",
      },
    });

    return NextResponse.json({ enquiry: serializeEnquiry(created) });
  } catch (err) {
    console.error("Create enquiry error:", err);
    return NextResponse.json({ error: "Failed to submit enquiry" }, { status: 500 });
  }
}
