"use client";

import React from "react";
import Link from "next/link";
import { MapPin, Phone, Mail, Clock, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/FestiveArtwork";
import { useStore } from "@/context/StoreContext";

export function Footer() {
  const { showroom } = useStore();

  return (
    <footer className="bg-[#FDF4EA] border-t border-[#EEDCC9] mt-16 no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <BrandLogo className="h-9 w-9" />
              <div>
                <p className="font-extrabold text-sm text-[#1F1D1B]">
                  {showroom.brandName}
                </p>
                <p className="text-[11px] font-semibold text-[#C8430A]">
                  {showroom.shortName || "Sivakasi Factory Direct & Showroom"}
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#5C554E]">
              Trusted Sivakasi fireworks retailer &amp; wholesale supplier offering 100%
              PESO-compliant and NEERI Green Crackers for Diwali, weddings, and family
              celebrations.
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] text-[#15803D] px-3 py-1 text-[11px] font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" /> License: {showroom.pesoLicense}
            </div>
          </div>

          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1F1D1B] mb-3">
              Shop &amp; Catalogue
            </h2>
            <ul className="space-y-2 text-xs text-[#5C554E]">
              <li><Link href="/shop" className="hover:text-[#C8430A]">All Crackers</Link></li>
              <li><Link href="/categories" className="hover:text-[#C8430A]">Fireworks Categories</Link></li>
              <li><Link href="/enquiry" className="hover:text-[#C8430A]">Bulk &amp; Corporate Enquiry</Link></li>
              <li><Link href="/cart" className="hover:text-[#C8430A]">Shopping Cart</Link></li>
              <li><Link href="/account" className="hover:text-[#C8430A]">Track Orders &amp; Enquiries</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1F1D1B] mb-3">
              Customer Care &amp; Policies
            </h2>
            <ul className="space-y-2 text-xs text-[#5C554E]">
              <li><Link href="/about" className="hover:text-[#C8430A]">About Our Sivakasi Heritage</Link></li>
              <li><Link href="/contact" className="hover:text-[#C8430A]">Contact Showroom</Link></li>
              <li><Link href="/policies/shipping" className="hover:text-[#C8430A]">Parcel &amp; Pickup Policy</Link></li>
              <li><Link href="/policies/refund" className="hover:text-[#C8430A]">Cancellation &amp; Refund Policy</Link></li>
              <li><Link href="/policies/terms" className="hover:text-[#C8430A]">Terms &amp; Safety Compliance</Link></li>
              <li><Link href="/policies/privacy" className="hover:text-[#C8430A]">Privacy Policy</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#1F1D1B] mb-3">
              {showroom.shortName || "Sivakasi Showroom"}
            </h2>
            <ul className="space-y-2.5 text-xs text-[#5C554E]">
              <li className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#C8430A] shrink-0 mt-0.5" />
                <span>{showroom.address}</span>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-[#C8430A] shrink-0" />
                <span>{showroom.phone}</span>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#C8430A] shrink-0" />
                <span>{showroom.email}</span>
              </li>
              <li className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#C8430A] shrink-0" />
                <span>{showroom.hours}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[#EEDCC9] flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-[#5C554E]">
          <p>
            © {new Date().getFullYear()} {showroom.brandName}. GSTIN: {showroom.gstin} • Outdoor celebratory use
            only.
          </p>
          <div className="flex items-center gap-4">
            <Link href="/admin/login" className="hover:text-[#C8430A] font-medium min-h-6 inline-flex items-center">
              Staff Admin Portal
            </Link>
            <Link href="/enquiry" className="hover:text-[#C8430A] font-medium min-h-6 inline-flex items-center">
              Bulk Enquiry
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
