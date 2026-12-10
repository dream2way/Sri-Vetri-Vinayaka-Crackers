import React from "react";
import Link from "next/link";
import { ShieldCheck, Award, Factory, Sparkles } from "lucide-react";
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
    // Fallback to defaults if Firestore is unreachable
  }
  return SHOWROOM;
}

export default async function AboutPage() {
  const showroom = await getLiveShowroom();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="rounded-3xl bg-[#FDF4EA] border border-[#EEDCC9] p-8 sm:p-10 space-y-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] px-3 py-1 text-xs font-bold">
          <Sparkles className="w-3.5 h-3.5 text-[#C8430A]" /> Sivakasi Heritage Since 1998
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1F1D1B]">
          About {showroom.brandName}
        </h1>
        <p className="text-sm sm:text-base text-[#5C554E] leading-relaxed">
          Located in the heart of India&apos;s fireworks capital at Sivakasi, Tamil Nadu,{" "}
          <strong className="text-[#1F1D1B]">{showroom.brandName}</strong> connects families,
          apartment associations, and corporate gifting teams directly with PESO-licensed
          manufacturers.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[
          {
            icon: ShieldCheck,
            title: "PESO & Green Certified",
            body: `Operating under license ${showroom.pesoLicense}, every stocked item follows CSIR-NEERI low-smoke & regulated decibel norms.`,
          },
          {
            icon: Factory,
            title: "Direct Sivakasi Sourcing",
            body: "Partnered with Sri Kaliswari, Standard, Ayyan, and Coronation Fireworks for fresh seasonal batches.",
          },
          {
            icon: Award,
            title: "Transparent Wholesale & Retail",
            body: "Enjoy upfront factory pricing online with GST invoices or request custom wholesale carton quotes.",
          },
        ].map((card) => (
          <div
            key={card.title}
            className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-2.5"
          >
            <div className="h-10 w-10 rounded-xl bg-[#FEECE2] text-[#C8430A] flex items-center justify-center">
              <card.icon className="w-5 h-5" />
            </div>
            <h2 className="font-extrabold text-base text-[#1F1D1B]">{card.title}</h2>
            <p className="text-xs text-[#5C554E] leading-relaxed">{card.body}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-3xl border border-[#EEDCC9] p-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-extrabold text-[#1F1D1B]">
            Ready to celebrate safely this season?
          </h2>
          <p className="text-xs text-[#5C554E] mt-1">
            Browse our full catalogue or visit our showroom at {showroom.address}.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/shop"
            className="rounded-xl bg-[#C8430A] text-white font-bold text-xs px-5 py-3"
          >
            Browse Shop
          </Link>
          <Link
            href="/contact"
            className="rounded-xl border border-[#EEDCC9] font-bold text-xs px-5 py-3 text-[#1F1D1B]"
          >
            Contact Showroom
          </Link>
        </div>
      </div>
    </div>
  );
}
