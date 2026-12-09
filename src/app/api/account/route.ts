import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";

export async function PATCH(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "CUSTOMER") {
      return NextResponse.json({ error: "Customer sign-in required" }, { status: 401 });
    }
    const body = await request.json();
    const updated = await prisma.user.update({
      where: { id: session.userId },
      data: {
        name: body.name !== undefined ? String(body.name) : undefined,
        phone: body.phone !== undefined ? String(body.phone) : undefined,
        city: body.city !== undefined ? String(body.city) : undefined,
        whatsappConsent:
          body.whatsappConsent !== undefined ? Boolean(body.whatsappConsent) : undefined,
        offerAlerts: body.offerAlerts !== undefined ? Boolean(body.offerAlerts) : undefined,
      },
    });
    return NextResponse.json({
      profile: {
        name: updated.name,
        email: updated.email,
        phone: updated.phone,
        city: updated.city,
        whatsappConsent: updated.whatsappConsent,
        offerAlerts: updated.offerAlerts,
      },
    });
  } catch (err) {
    console.error("Update profile error:", err);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "CUSTOMER") {
      return NextResponse.json({ error: "Customer sign-in required" }, { status: 401 });
    }
    const body = await request.json();

    if (body.action === "add_address") {
      const addr = body.address;
      if (addr.isDefault) {
        await prisma.address.updateMany({
          where: { userId: session.userId },
          data: { isDefault: false },
        });
      }
      const created = await prisma.address.create({
        data: {
          userId: session.userId,
          label: String(addr.label || "Home"),
          name: String(addr.name || session.name),
          line: String(addr.line || ""),
          city: String(addr.city || ""),
          pincode: String(addr.pincode || ""),
          phone: String(addr.phone || ""),
          isDefault: Boolean(addr.isDefault),
        },
      });
      return NextResponse.json({ address: created });
    }

    if (body.action === "set_default_address") {
      await prisma.address.updateMany({
        where: { userId: session.userId },
        data: { isDefault: false },
      });
      await prisma.address.update({
        where: { id: String(body.id) },
        data: { isDefault: true },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "save_list") {
      const created = await prisma.savedEnquiryList.create({
        data: {
          userId: session.userId,
          name: String(body.name || "Saved Festive List"),
          date: new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          productIdsJson: JSON.stringify(Array.isArray(body.productIds) ? body.productIds : []),
        },
      });
      return NextResponse.json({
        list: {
          id: created.id,
          name: created.name,
          date: created.date,
          productIds: JSON.parse(created.productIdsJson),
        },
      });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    console.error("Account POST error:", err);
    return NextResponse.json({ error: "Account action failed" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getSessionUser();
    if (!session || session.role !== "CUSTOMER") {
      return NextResponse.json({ error: "Customer sign-in required" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("addressId");
    if (!id) return NextResponse.json({ error: "addressId required" }, { status: 400 });

    await prisma.address.deleteMany({
      where: { id, userId: session.userId },
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete address error:", err);
    return NextResponse.json({ error: "Failed to delete address" }, { status: 500 });
  }
}
