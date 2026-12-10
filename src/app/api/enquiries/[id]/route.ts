import { NextResponse } from "next/server";
import { COLLECTIONS, getDb, logAdminActivity } from "@/lib/firebase-admin";
import { getSessionUser } from "@/lib/auth";
import { serializeEnquiry, type DbEnquiry } from "@/lib/serializers";
import { isValidDocId } from "@/lib/utils";

export async function PATCH(
  request: Request,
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
      return NextResponse.json({ error: "Invalid enquiry ID" }, { status: 400 });
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
    }
    const db = getDb();
    const ref = db.collection(COLLECTIONS.enquiries).doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Enquiry not found" }, { status: 404 });
    }

    const ALLOWED_STATUSES = new Set([
      "New",
      "Under Review",
      "Responded",
      "Closed",
    ]);
    const nextStatus = String(body.status || "");
    if (!ALLOWED_STATUSES.has(nextStatus)) {
      return NextResponse.json(
        { error: "Invalid enquiry status value" },
        { status: 400 }
      );
    }

    const patch: Record<string, unknown> = { status: nextStatus };
    if (body.staffNote !== undefined) {
      patch.staffNote = body.staffNote === null ? "" : String(body.staffNote);
    }

    await ref.update(patch);
    const updated = {
      ...(snap.data() as DbEnquiry),
      ...patch,
      id,
    } as DbEnquiry;

    await logAdminActivity({
      title: `Marked Enquiry ${id} as ${updated.status}`,
      by: session.name,
      dotColor: "bg-[#15803D]",
    });

    return NextResponse.json({ enquiry: serializeEnquiry(updated) });
  } catch (err) {
    console.error("Update enquiry error:", err);
    return NextResponse.json(
      { error: "Failed to update enquiry" },
      { status: 500 }
    );
  }
}
