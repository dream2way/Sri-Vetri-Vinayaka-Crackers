"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle, ShoppingBag, Store } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { formatWhatsappNumber } from "@/lib/utils";

export function FloatingActions() {
  const pathname = usePathname();
  const { enquiryIds, cartCount, setCartOpen, toastMessage, showroom, trackWhatsappClick } =
    useStore();
  const waNumber = formatWhatsappNumber(showroom.whatsappNumber, "919876543210");
  const waHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    `Hello ${showroom.brandName}, I have a question about your crackers catalogue & orders.`
  )}`;
  const showShopNow = pathname !== "/shop";

  return (
    <>
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-20 right-4 z-50 rounded-xl bg-[#1F1D1B] text-white px-4 py-2.5 text-xs font-semibold shadow-lg border border-[#3F3A36] no-print">
          {toastMessage}
        </div>
      )}

      {/* Desktop Floating Shop Now & WhatsApp Icons */}
      <div className="hidden md:flex fixed bottom-6 right-6 z-40 flex-col items-end gap-3 no-print">
        {showShopNow && (
          <Link
            href="/shop"
            aria-label="Shop Now"
            className="group relative flex items-center justify-center h-13 w-13 rounded-full bg-[#C8430A] hover:bg-[#A83607] text-white shadow-xl transition-transform hover:scale-105"
          >
            <span className="pointer-events-none absolute right-16 whitespace-nowrap rounded-full bg-[#1F1D1B] text-white px-3 py-1 text-xs font-bold shadow-md opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
              Shop Now
            </span>
            <Store className="w-6 h-6" />
          </Link>
        )}

        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={trackWhatsappClick}
          aria-label="Chat on WhatsApp"
          className="group relative flex items-center justify-center h-13 w-13 rounded-full bg-[#15803D] hover:bg-[#166534] text-white shadow-xl transition-transform hover:scale-105"
        >
          <span className="pointer-events-none absolute right-16 whitespace-nowrap rounded-full bg-[#1F1D1B] text-white px-3 py-1 text-xs font-bold shadow-md opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity">
            WhatsApp
          </span>
          <MessageCircle className="w-6 h-6" />
        </a>
      </div>

      {/* Mobile Sticky Bottom Action Bar (matching mobile mockup) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EEDCC9] px-3 py-2.5 flex items-center gap-2 no-print">
        <Link
          href="/enquiry"
          className="flex-1 text-center rounded-xl bg-[#C8430A] text-white text-xs font-bold py-3 px-3"
        >
          Review Enquiry List ({enquiryIds.length})
        </Link>
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          aria-label={`Open cart (${cartCount} items)`}
          className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] text-[#1F1D1B] text-xs font-bold py-3 px-3"
        >
          <ShoppingBag className="w-4 h-4 text-[#C8430A]" />
          <span>{cartCount}</span>
        </button>
        {showShopNow && (
          <Link
            href="/shop"
            aria-label="Shop Now"
            className="h-10 w-10 shrink-0 rounded-full bg-[#C8430A] text-white flex items-center justify-center"
          >
            <Store className="w-5 h-5" />
          </Link>
        )}
        <a
          href={waHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={trackWhatsappClick}
          aria-label="WhatsApp"
          className="h-10 w-10 shrink-0 rounded-full bg-[#15803D] text-white flex items-center justify-center"
        >
          <MessageCircle className="w-5 h-5" />
        </a>
      </div>
    </>
  );
}
