import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser } from "@/lib/auth";

export async function PATCH(request: Request) {
  try {
    await ensureDatabaseSeeded();
    const session = await getSessionUser();
    if (!session || session.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });
    }
    const body = await request.json();

    const updated = await prisma.showroomSetting.update({
      where: { id: "main" },
      data: {
        brandName: body.brandName !== undefined ? String(body.brandName) : undefined,
        shortName: body.shortName !== undefined ? String(body.shortName) : undefined,
        address: body.address !== undefined ? String(body.address) : undefined,
        phone: body.phone !== undefined ? String(body.phone) : undefined,
        whatsappNumber:
          body.whatsappNumber !== undefined ? String(body.whatsappNumber) : undefined,
        email: body.email !== undefined ? String(body.email) : undefined,
        hours: body.hours !== undefined ? String(body.hours) : undefined,
        gstin: body.gstin !== undefined ? String(body.gstin) : undefined,
        pesoLicense: body.pesoLicense !== undefined ? String(body.pesoLicense) : undefined,
        specialOfferEnabled:
          body.specialOfferEnabled !== undefined ? Boolean(body.specialOfferEnabled) : undefined,
        specialOfferBadge:
          body.specialOfferBadge !== undefined ? String(body.specialOfferBadge) : undefined,
        specialOfferTitle:
          body.specialOfferTitle !== undefined ? String(body.specialOfferTitle) : undefined,
        specialOfferSubtitle:
          body.specialOfferSubtitle !== undefined ? String(body.specialOfferSubtitle) : undefined,
        specialOfferImageUrl:
          body.specialOfferImageUrl !== undefined ? String(body.specialOfferImageUrl) : undefined,
        specialOfferCtaText:
          body.specialOfferCtaText !== undefined ? String(body.specialOfferCtaText) : undefined,
        specialOfferCtaLink:
          body.specialOfferCtaLink !== undefined ? String(body.specialOfferCtaLink) : undefined,
      },
    });

    return NextResponse.json({ showroom: updated });
  } catch (err) {
    console.error("Update showroom error:", err);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}

export async function POST() {
  try {
    await ensureDatabaseSeeded();
    const updated = await prisma.showroomSetting.update({
      where: { id: "main" },
      data: { whatsappClicks: { increment: 1 } },
    });
    return NextResponse.json({ whatsappClicks: updated.whatsappClicks });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
