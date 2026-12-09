import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser } from "@/lib/auth";
import {
  serializeProduct,
  serializeOrder,
  serializeEnquiry,
  serializeCategory,
  serializeCoupon,
} from "@/lib/serializers";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDatabaseSeeded();
    const session = await getSessionUser();

    const [showroom, categories, products, coupons] = await Promise.all([
      prisma.showroomSetting.findUnique({ where: { id: "main" } }),
      prisma.category.findMany(),
      prisma.product.findMany({
        include: { reviews: { orderBy: { createdAt: "desc" } } },
        orderBy: { createdAt: "asc" },
      }),
      prisma.coupon.findMany(),
    ]);

    let orders: ReturnType<typeof serializeOrder>[] = [];
    let enquiries: ReturnType<typeof serializeEnquiry>[] = [];
    let customers: {
      id: string;
      name: string;
      email: string;
      phone: string;
      city: string;
      ordersCount: number;
      enquiriesCount: number;
      totalSpent: number;
      joinedDate: string;
      whatsappConsent: boolean;
    }[] = [];
    let adminActivity: {
      id: string;
      title: string;
      by: string;
      time: string;
      dotColor: string;
    }[] = [];
    let customerProfile = null;
    let addresses: {
      id: string;
      label: string;
      name: string;
      line: string;
      city: string;
      pincode: string;
      phone: string;
      isDefault: boolean;
    }[] = [];
    let savedLists: {
      id: string;
      name: string;
      date: string;
      productIds: string[];
    }[] = [];

    if (session?.role === "ADMIN") {
      const [dbOrders, dbEnquiries, dbUsers, dbActivity] = await Promise.all([
        prisma.order.findMany({
          include: { items: true },
          orderBy: { createdAt: "desc" },
        }),
        prisma.enquiry.findMany({ orderBy: { createdAt: "desc" } }),
        prisma.user.findMany({
          where: { role: "CUSTOMER" },
          include: { orders: true },
          orderBy: { createdAt: "desc" },
        }),
        prisma.adminActivity.findMany({
          orderBy: { createdAt: "desc" },
          take: 12,
        }),
      ]);

      orders = dbOrders.map(serializeOrder);
      enquiries = dbEnquiries.map(serializeEnquiry);
      adminActivity = dbActivity.map((a) => ({
        id: a.id,
        title: a.title,
        by: a.by,
        time: a.time,
        dotColor: a.dotColor,
      }));
      customers = dbUsers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        city: u.city,
        ordersCount: u.orders.length,
        enquiriesCount: enquiries.filter((e) => e.phone === u.phone).length,
        totalSpent: u.orders.reduce((s, o) => s + o.total, 0),
        joinedDate: u.joinedDate,
        whatsappConsent: u.whatsappConsent,
      }));
    } else if (session?.role === "CUSTOMER") {
      const user = await prisma.user.findUnique({
        where: { id: session.userId },
        include: {
          addresses: true,
          savedLists: true,
          orders: { include: { items: true }, orderBy: { createdAt: "desc" } },
        },
      });
      if (user) {
        customerProfile = {
          name: user.name,
          email: user.email,
          phone: user.phone,
          city: user.city,
          whatsappConsent: user.whatsappConsent,
          offerAlerts: user.offerAlerts,
        };
        addresses = user.addresses.map((a) => ({
          id: a.id,
          label: a.label,
          name: a.name,
          line: a.line,
          city: a.city,
          pincode: a.pincode,
          phone: a.phone,
          isDefault: a.isDefault,
        }));
        savedLists = user.savedLists.map((l) => ({
          id: l.id,
          name: l.name,
          date: l.date,
          productIds: JSON.parse(l.productIdsJson || "[]"),
        }));
        orders = user.orders.map(serializeOrder);
        const userEnquiries = await prisma.enquiry.findMany({
          where: { phone: user.phone },
          orderBy: { createdAt: "desc" },
        });
        enquiries = userEnquiries.map(serializeEnquiry);
      }
    }

    return NextResponse.json({
      session,
      showroom,
      categories: categories.map(serializeCategory),
      products: products.map(serializeProduct),
      coupons: coupons.map(serializeCoupon),
      orders,
      enquiries,
      customers,
      adminActivity,
      customerProfile,
      addresses,
      savedLists,
    });
  } catch (err) {
    console.error("Bootstrap error:", err);
    return NextResponse.json({ error: "Failed to load store data" }, { status: 500 });
  }
}
