import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { COLLECTIONS, getDb } from "@/lib/firebase-admin";
import { SHOWROOM } from "@/data/store";

export const dynamic = "force-dynamic";

async function getLiveShowroom() {
  try {
    const snap = await getDb()
      .collection(COLLECTIONS.settings)
      .doc("main")
      .get();
    if (snap.exists) {
      return { ...SHOWROOM, ...snap.data() };
    }
  } catch {
    // Fallback to default showroom constants if Firestore is unreachable
  }
  return SHOWROOM;
}

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const showroom = await getLiveShowroom();

  const POLICY_MAP: Record<
    string,
    { title: string; updated: string; sections: { heading: string; body: string }[] }
  > = {
    shipping: {
      title: "Parcel Dispatch & Showroom Pickup Policy",
      updated: "October 2026",
      sections: [
        {
          heading: "Authorized Fireworks Parcel Carriers",
          body: "Per Explosive Rules, crackers cannot be transported by regular air mail. All orders are dispatched via licensed road parcel transport hubs across Tamil Nadu, Puducherry, Kerala, Karnataka, and Andhra Pradesh.",
        },
        {
          heading: "Dispatch Timelines & Free Shipping",
          body: "Orders placed before 2:00 PM are packed the same day in moisture-resistant cartons. Orders above ₹2,000 qualify for free parcel hub shipping within Tamil Nadu.",
        },
        {
          heading: "Sivakasi Showroom Pickup",
          body: `Select Showroom Pickup at checkout to collect your pre-packed order at ${showroom.address} with zero shipping fee.`,
        },
      ],
    },
    refund: {
      title: "Cancellation & Refund Policy",
      updated: "October 2026",
      sections: [
        {
          heading: "Order Cancellations",
          body: `Orders may be cancelled before dispatch confirmation from our Sivakasi warehouse by contacting ${showroom.phone} or ${showroom.email} for a 100% refund to the original payment method.`,
        },
        {
          heading: "Damaged Cartons",
          body: "Please inspect the outer sealed carton at the parcel hub or delivery counter. Any transit damage reported with unboxing photos within 24 hours is replaced or refunded.",
        },
      ],
    },
    terms: {
      title: "Terms of Sale & PESO Safety Compliance",
      updated: "October 2026",
      sections: [
        {
          heading: "Age Requirement & Outdoor Use",
          body: "Fireworks are sold strictly to adults (18+) for outdoor celebratory use in accordance with local municipal and Supreme Court green-cracker guidelines.",
        },
        {
          heading: "Safety Compliance",
          body: `All products sold by ${showroom.brandName} (GSTIN: ${showroom.gstin}) carry valid PESO batch details under dealer license ${showroom.pesoLicense}. Keep water handy and maintain safe clearance during ignition.`,
        },
      ],
    },
    privacy: {
      title: "Customer Privacy & Consent Policy",
      updated: "October 2026",
      sections: [
        {
          heading: "Data Collected",
          body: "We collect your name, phone number, city, and delivery address solely to process GST invoices, coordinate parcel dispatch, and respond to WhatsApp/web enquiries.",
        },
        {
          heading: "WhatsApp Consent",
          body: "You may update or withdraw WhatsApp communication consent anytime from your Customer Account → Privacy Settings panel.",
        },
      ],
    },
  };

  const policy = POLICY_MAP[slug];
  if (!policy) {
    notFound();
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/" className="text-xs font-bold text-[#C8430A] hover:underline">
          ← Back to Home
        </Link>
        <span className="text-xs text-[#5C554E]">Last Updated: {policy.updated}</span>
      </div>

      <div className="bg-white rounded-3xl border border-[#EEDCC9] p-6 sm:p-10 space-y-6">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">{policy.title}</h1>
        <div className="space-y-5">
          {policy.sections.map((sec) => (
            <section key={sec.heading} className="space-y-1.5">
              <h2 className="font-bold text-base text-[#1F1D1B]">{sec.heading}</h2>
              <p className="text-sm text-[#5C554E] leading-relaxed">{sec.body}</p>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
