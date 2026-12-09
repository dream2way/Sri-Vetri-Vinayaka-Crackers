import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { serializeEnquiry } from "@/lib/serializers";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });
    }
    const { id } = await params;
    const body = await request.json();

    const updated = await prisma.enquiry.update({
      where: { id },
      data: {
        status: String(body.status),
        staffNote: body.staffNote !== undefined ? String(body.staffNote) : undefined,
      },
    });

    await prisma.adminActivity.create({
      data: {
        title: `Marked Enquiry ${id} as ${updated.status}`,
        by: session.name,
        time: "Just now",
        dotColor: "bg-[#15803D]",
      },
    });

    return NextResponse.json({ enquiry: serializeEnquiry(updated) });
  } catch (err) {
    console.error("Update enquiry error:", err);
    return NextResponse.json({ error: "Failed to update enquiry" }, { status: 500 });
  }
}
