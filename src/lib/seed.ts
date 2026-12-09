import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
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
  const existingShowroom = await prisma.showroomSetting.findUnique({
    where: { id: "main" },
  });
  if (existingShowroom) return;

  await prisma.showroomSetting.create({
    data: {
      id: "main",
      brandName: SHOWROOM.brandName,
      shortName: SHOWROOM.shortName,
      address: SHOWROOM.address,
      phone: SHOWROOM.phone,
      whatsappNumber: SHOWROOM.whatsappNumber,
      email: SHOWROOM.email,
      hours: SHOWROOM.hours,
      gstin: SHOWROOM.gstin,
      pesoLicense: SHOWROOM.pesoLicense,
      whatsappClicks: 1245,
    },
  });

  for (const cat of CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: {},
      create: cat,
    });
  }

  for (const p of PRODUCTS) {
    await prisma.product.upsert({
      where: { id: p.id },
      update: {},
      create: {
        id: p.id,
        slug: p.slug,
        sku: p.sku,
        name: p.name,
        shortDesc: p.shortDesc,
        categorySlug: p.categorySlug,
        categoryName: p.categoryName,
        manufacturer: p.manufacturer,
        mrp: p.mrp,
        price: p.price,
        stock: p.stock,
        packContents: p.packContents,
        burnDuration: p.burnDuration,
        soundProfile: p.soundProfile,
        recommendedAge: p.recommendedAge,
        pesoCompliant: p.pesoCompliant,
        greenCracker: p.greenCracker,
        pesoBatchRef: p.pesoBatchRef,
        safetyInstruction: p.safetyInstruction,
        overviewTitle: p.overviewTitle,
        overviewBody: p.overviewBody,
        featured: p.featured,
        status: p.status,
        rating: p.rating,
        reviewCount: p.reviewCount,
        artVariant: p.artVariant,
        bulkTiersJson: JSON.stringify(p.bulkTiers),
        specsJson: JSON.stringify(p.specs),
      },
    });

    for (const r of p.reviews) {
      await prisma.productReview.upsert({
        where: { id: r.id },
        update: {},
        create: {
          id: r.id,
          productId: p.id,
          author: r.author,
          city: r.city,
          rating: r.rating,
          date: r.date,
          comment: r.comment,
          verified: r.verified,
        },
      });
    }
  }

  // Seed Admin staff account
  await prisma.user.upsert({
    where: { email: "admin@srivetrivinayakacrackers.in" },
    update: {},
    create: {
      id: "usr-admin-1",
      name: "Vetriivelan S.",
      email: "admin@srivetrivinayakacrackers.in",
      phone: "+91 98765 43210",
      city: "Sivakasi",
      passwordHash: hashPassword("SvvAdmin@2026"),
      role: "ADMIN",
      whatsappConsent: true,
      offerAlerts: true,
      joinedDate: "01 Sep 2026",
    },
  });

  // Seed Customer accounts
  const customerPass = hashPassword("Festive@2026");
  for (const c of INITIAL_CUSTOMERS) {
    await prisma.user.upsert({
      where: { email: c.email },
      update: {},
      create: {
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        city: c.city,
        passwordHash: customerPass,
        role: "CUSTOMER",
        whatsappConsent: c.whatsappConsent,
        offerAlerts: true,
        joinedDate: c.joinedDate,
      },
    });
  }

  // Default addresses & saved lists for Karthik
  await prisma.address.createMany({
    data: [
      {
        id: "addr-1",
        userId: "CUS-101",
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
        userId: "CUS-101",
        label: "Office / Corporate",
        name: "Madurai Tech Park",
        line: "ELCOT IT Park, Ring Road",
        city: "Madurai",
        pincode: "625020",
        phone: "+91 98765 43210",
        isDefault: false,
      },
    ],
  });

  await prisma.savedEnquiryList.createMany({
    data: [
      {
        id: "list-diwali-family",
        userId: "CUS-101",
        name: "Diwali Family Night Pack",
        date: "10 Oct 2026",
        productIdsJson: JSON.stringify(["prod-1", "prod-2", "prod-3", "prod-5"]),
      },
      {
        id: "list-kids-safe",
        userId: "CUS-101",
        name: "Kids Silent Evening Box",
        date: "04 Oct 2026",
        productIdsJson: JSON.stringify(["prod-1", "prod-6", "prod-10"]),
      },
    ],
  });

  for (const ord of INITIAL_ORDERS) {
    await prisma.order.upsert({
      where: { id: ord.id },
      update: {},
      create: {
        id: ord.id,
        date: ord.date,
        userId: ord.customerEmail === "karthik@example.com" ? "CUS-101" : null,
        customerName: ord.customerName,
        customerEmail: ord.customerEmail,
        customerPhone: ord.customerPhone,
        city: ord.city,
        address: ord.address,
        pincode: ord.pincode,
        paymentMethod: ord.paymentMethod,
        paymentStatus: ord.paymentStatus,
        status: ord.status,
        trackingNumber: ord.trackingNumber ?? null,
        subtotal: ord.subtotal,
        discount: ord.discount,
        gst: ord.gst,
        shipping: ord.shipping,
        total: ord.total,
        items: {
          create: ord.items.map((it) => ({
            sku: it.sku,
            name: it.name,
            category: it.category,
            qty: it.qty,
            unitPrice: it.unitPrice,
          })),
        },
      },
    });
  }

  for (const enq of INITIAL_ENQUIRIES) {
    await prisma.enquiry.upsert({
      where: { id: enq.id },
      update: {},
      create: {
        id: enq.id,
        date: enq.date,
        customerName: enq.customerName,
        phone: enq.phone,
        city: enq.city,
        channel: enq.channel,
        status: enq.status,
        itemsSummary: enq.itemsSummary,
        itemNamesJson: JSON.stringify(enq.itemNames),
        notes: enq.notes,
        staffNote: enq.staffNote ?? "",
      },
    });
  }

  for (const c of INITIAL_COUPONS) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: {},
      create: c,
    });
  }

  await prisma.adminActivity.createMany({
    data: [
      {
        id: "act-1",
        title: 'Published "Golden Star Sparklers 30cm"',
        by: "Manager",
        time: "18 mins ago",
        dotColor: "bg-[#C8430A]",
      },
      {
        id: "act-2",
        title: "Marked Enquiry SVV-ENQ-2046 as Responded",
        by: "Support Staff",
        time: "1 hour ago",
        dotColor: "bg-[#15803D]",
      },
      {
        id: "act-3",
        title: "Dispatched Order SVV-ORD-2026-1047 (KPN Parcel)",
        by: "Dispatch Desk",
        time: "Yesterday",
        dotColor: "bg-[#D97706]",
      },
    ],
  });
}
