import { NextResponse } from "next/server";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getSessionUser } from "@/lib/auth";
import {
  serializeProduct,
  serializeOrder,
  serializeEnquiry,
  serializeCategory,
  serializeCoupon,
  type DbEnquiry,
  type DbOrder,
  type DbProduct,
  type DbUser,
} from "@/lib/serializers";
import type { Category, CouponRecord } from "@/data/store";
import { normalizeIndianPhone } from "@/lib/utils";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureDatabaseSeeded();
    const db = getDb();
    const session = await getSessionUser();

    const [showroomSnap, categoriesSnap, productsSnap, couponsSnap] =
      await Promise.all([
        db.collection(COLLECTIONS.settings).doc("main").get(),
        db.collection(COLLECTIONS.categories).get(),
        db.collection(COLLECTIONS.products).get(),
        db.collection(COLLECTIONS.coupons).get(),
      ]);

    const showroom = showroomSnap.exists ? showroomSnap.data() : null;
    const categories = categoriesSnap.docs.map((d) =>
      serializeCategory({ slug: d.id, ...(d.data() as Partial<Category>) })
    );
    const isAdmin = session?.role === "ADMIN";
    const products = productsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Partial<DbProduct>) }))
      .sort((a, b) => Number(a.createdAtMs || 0) - Number(b.createdAtMs || 0))
      .map((p) => serializeProduct(p))
      .filter((p) => isAdmin || p.status === "Published");
    const coupons = couponsSnap.docs.map((d) =>
      serializeCoupon({ code: d.id, ...(d.data() as Partial<CouponRecord>) })
    );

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
    let addresses: DbUser["addresses"] = [];
    let savedLists: DbUser["savedLists"] = [];

    if (session?.role === "ADMIN") {
      const [ordersSnap, enquiriesSnap, usersSnap, activitySnap] =
        await Promise.all([
          db.collection(COLLECTIONS.orders).get(),
          db.collection(COLLECTIONS.enquiries).get(),
          db
            .collection(COLLECTIONS.users)
            .where("role", "==", "CUSTOMER")
            .get(),
          db
            .collection(COLLECTIONS.adminActivity)
            .orderBy("createdAtMs", "desc")
            .limit(12)
            .get(),
        ]);

      const rawOrders = ordersSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Partial<DbOrder>) }))
        .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));

      orders = rawOrders.map((o) => serializeOrder(o));
      enquiries = enquiriesSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Partial<DbEnquiry>) }))
        .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0))
        .map((e) => serializeEnquiry(e));

      adminActivity = activitySnap.docs.map((d) => {
        const a = d.data() as {
          id?: string;
          title: string;
          by: string;
          time: string;
          dotColor?: string;
        };
        return {
          id: a.id || d.id,
          title: a.title,
          by: a.by,
          time: a.time,
          dotColor: a.dotColor || "bg-[#C8430A]",
        };
      });

      const dbUsers = usersSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Partial<DbUser>) }))
        .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0));

      customers = dbUsers.map((u) => {
        const userOrders = rawOrders.filter(
          (o) => o.userId === u.id && o.status !== "Cancelled"
        );
        return {
          id: u.id,
          name: String(u.name || ""),
          email: String(u.email || ""),
          phone: String(u.phone || ""),
          city: String(u.city || ""),
          ordersCount: userOrders.length,
          enquiriesCount: enquiries.filter((e) => e.phone === u.phone).length,
          totalSpent: userOrders.reduce((s, o) => s + Number(o.total || 0), 0),
          joinedDate: String(u.joinedDate || ""),
          whatsappConsent: Boolean(u.whatsappConsent),
        };
      });
    } else if (session?.role === "CUSTOMER") {
      const userSnap = await db
        .collection(COLLECTIONS.users)
        .doc(session.userId)
        .get();
      if (userSnap.exists) {
        const user = userSnap.data() as DbUser;
        customerProfile = {
          name: user.name,
          email: user.email,
          phone: user.phone,
          city: user.city,
          whatsappConsent: user.whatsappConsent,
          offerAlerts: user.offerAlerts,
        };
        addresses = Array.isArray(user.addresses) ? user.addresses : [];
        savedLists = Array.isArray(user.savedLists) ? user.savedLists : [];

        const normalizedPhone = user.phone
          ? normalizeIndianPhone(user.phone)
          : "";
        const [ordersSnap, exactEnquiriesSnap, normEnquiriesSnap] = await Promise.all([
          db
            .collection(COLLECTIONS.orders)
            .where("userId", "==", session.userId)
            .get(),
          user.phone
            ? db
                .collection(COLLECTIONS.enquiries)
                .where("phone", "==", user.phone)
                .get()
            : Promise.resolve(null),
          normalizedPhone.length >= 10
            ? db
                .collection(COLLECTIONS.enquiries)
                .where("phoneNormalized", "==", normalizedPhone)
                .get()
            : Promise.resolve(null),
        ]);

        orders = ordersSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Partial<DbOrder>) }))
          .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0))
          .map((o) => serializeOrder(o));

        const seenEnq = new Map<string, Partial<DbEnquiry> & { id: string }>();
        for (const snap of [exactEnquiriesSnap, normEnquiriesSnap]) {
          if (!snap) continue;
          for (const d of snap.docs) {
            if (!seenEnq.has(d.id)) {
              seenEnq.set(d.id, { id: d.id, ...(d.data() as Partial<DbEnquiry>) });
            }
          }
        }
        enquiries = Array.from(seenEnq.values())
          .sort((a, b) => Number(b.createdAtMs || 0) - Number(a.createdAtMs || 0))
          .map((e) => serializeEnquiry(e));
      }
    }

    return NextResponse.json({
      session,
      showroom,
      categories,
      products,
      coupons,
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
    return NextResponse.json(
      { error: "Failed to load store data" },
      { status: 500 }
    );
  }
}
