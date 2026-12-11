import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { hashPassword } from "@/lib/auth";
import { normalizeIndianPhone } from "@/lib/utils";
import {
  SHOWROOM,
  CATEGORIES,
  PRODUCTS,
  INITIAL_ORDERS,
  INITIAL_ENQUIRIES,
  INITIAL_CUSTOMERS,
  INITIAL_COUPONS,
} from "@/data/store";

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded() {
  if (!seedPromise) {
    seedPromise = runSeedIfEmpty().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeedIfEmpty() {
  const db = getDb();
  const showroomRef = db.collection(COLLECTIONS.settings).doc("main");
  const existingShowroom = await showroomRef.get();
  if (existingShowroom.exists) return;

  const batch = db.batch();
  const baseTime = Date.now();

  batch.set(showroomRef, {
    id: "main",
    ...SHOWROOM,
    whatsappClicks: 0,
  });

  for (const cat of CATEGORIES) {
    batch.set(db.collection(COLLECTIONS.categories).doc(cat.slug), cat);
  }

  PRODUCTS.forEach((p, idx) => {
    batch.set(db.collection(COLLECTIONS.products).doc(p.id), {
      ...p,
      imageUrl: p.imageUrl || "",
      galleryImages: p.galleryImages ?? [],
      createdAtMs: baseTime + idx,
    });
  });

  for (const c of INITIAL_COUPONS) {
    batch.set(db.collection(COLLECTIONS.coupons).doc(c.code), c);
  }

  const adminEmail = (
    process.env.ADMIN_INITIAL_EMAIL || "admin@srivetrivinayakacrackers.in"
  )
    .trim()
    .toLowerCase();
  const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || "SvvAdmin@2026";
  if (
    process.env.NODE_ENV === "production" &&
    !process.env.ADMIN_INITIAL_PASSWORD
  ) {
    console.warn(
      "[security] Seeding initial admin with default password. Set ADMIN_INITIAL_PASSWORD or change it immediately."
    );
  }

  batch.set(db.collection(COLLECTIONS.users).doc("usr-admin-1"), {
    id: "usr-admin-1",
    name: "Vetriivelan S.",
    email: adminEmail,
    phone: SHOWROOM.phone,
    city: "Sivakasi",
    passwordHash: hashPassword(adminPassword),
    role: "ADMIN",
    whatsappConsent: true,
    offerAlerts: true,
    joinedDate: "01 Sep 2026",
    createdAtMs: baseTime,
    addresses: [],
    savedLists: [],
  });

  // Seed demo customers, orders, enquiries, and activity only when explicitly enabled
  if (process.env.SEED_DEMO_DATA === "true") {
    const customerPass = hashPassword("Festive@2026");
    INITIAL_CUSTOMERS.forEach((c, idx) => {
      const addresses =
        c.id === "CUS-101"
          ? [
              {
                id: "addr-1",
                label: "Default Home",
                name: "Karthik Subramanian",
                line: "18 West Masi Street",
                city: "Madurai",
                pincode: "625001",
                phone: "+91 98765 43210",
                isDefault: true,
              },
              {
                id: "addr-2",
                label: "Office / Corporate",
                name: "Madurai Tech Park",
                line: "ELCOT IT Park, Ring Road",
                city: "Madurai",
                pincode: "625020",
                phone: "+91 98765 43210",
                isDefault: false,
              },
            ]
          : [];

      const savedLists =
        c.id === "CUS-101"
          ? [
              {
                id: "list-diwali-family",
                name: "Diwali Family Night Pack",
                date: "10 Oct 2026",
                productIds: ["prod-1", "prod-2", "prod-3", "prod-5"],
              },
              {
                id: "list-kids-safe",
                name: "Kids Silent Evening Box",
                date: "04 Oct 2026",
                productIds: ["prod-1", "prod-6", "prod-10"],
              },
            ]
          : [];

      batch.set(db.collection(COLLECTIONS.users).doc(c.id), {
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        phoneNormalized: normalizeIndianPhone(c.phone),
        city: c.city,
        passwordHash: customerPass,
        role: "CUSTOMER",
        whatsappConsent: c.whatsappConsent,
        offerAlerts: true,
        joinedDate: c.joinedDate,
        createdAtMs: baseTime + idx + 1,
        addresses,
        savedLists,
      });
    });

    const productIdBySku = new Map(PRODUCTS.map((p) => [p.sku, p.id]));
    INITIAL_ORDERS.forEach((ord, idx) => {
      batch.set(db.collection(COLLECTIONS.orders).doc(ord.id), {
        ...ord,
        items: ord.items.map((it) => ({
          ...it,
          productId: productIdBySku.get(it.sku) ?? undefined,
        })),
        stockDeducted: ord.status !== "Pending" || ord.paymentStatus === "Paid",
        userId: ord.customerEmail === "karthik@example.com" ? "CUS-101" : null,
        trackingNumber: ord.trackingNumber ?? null,
        createdAtMs: baseTime + idx,
      });
    });

    INITIAL_ENQUIRIES.forEach((enq, idx) => {
      batch.set(db.collection(COLLECTIONS.enquiries).doc(enq.id), {
        ...enq,
        phoneNormalized: normalizeIndianPhone(enq.phone),
        staffNote: enq.staffNote ?? "",
        createdAtMs: baseTime + idx,
      });
    });

    const demoActivities = [
      {
        id: "act-1",
        title: 'Published "Golden Star Sparklers 30cm"',
        by: "Manager",
        time: "18 mins ago",
        dotColor: "bg-[#C8430A]",
        createdAtMs: baseTime + 3,
      },
      {
        id: "act-2",
        title: "Marked Enquiry SVV-ENQ-2046 as Responded",
        by: "Support Staff",
        time: "1 hour ago",
        dotColor: "bg-[#15803D]",
        createdAtMs: baseTime + 2,
      },
      {
        id: "act-3",
        title: "Dispatched Order SVV-ORD-2026-1047 (KPN Parcel)",
        by: "Dispatch Desk",
        time: "Yesterday",
        dotColor: "bg-[#D97706]",
        createdAtMs: baseTime + 1,
      },
    ];
    for (const act of demoActivities) {
      batch.set(db.collection(COLLECTIONS.adminActivity).doc(act.id), act);
    }
  }

  await batch.commit();
}
