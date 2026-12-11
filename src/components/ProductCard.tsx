"use client";

import React from "react";
import Link from "next/link";
import { Heart, MessageCircle, ShoppingBag, ClipboardList, ShieldCheck } from "lucide-react";
import type { Product } from "@/data/store";
import { formatINR, discountPercent, formatWhatsappNumber } from "@/lib/utils";
import { ProductMedia } from "@/components/FestiveArtwork";
import { useStore } from "@/context/StoreContext";

export function ProductCard({
  product,
  compact = false,
  headingLevel = "h2",
}: {
  product: Product;
  compact?: boolean;
  headingLevel?: "h2" | "h3";
}) {
  const { addToCart, addToEnquiry, enquiryIds, wishlistIds, toggleWishlist, showroom, trackWhatsappClick } =
    useStore();
  const off = discountPercent(product.mrp, product.price);
  const inEnquiry = enquiryIds.includes(product.id);
  const isWishlisted = wishlistIds.includes(product.id);
  const isLowStock = product.stock > 0 && product.stock <= 12;

  const waText = encodeURIComponent(
    `Hello ${showroom.brandName}, I'd like details & availability for ${product.name} (SKU: ${product.sku}).`
  );
  const waNumber = formatWhatsappNumber(showroom.whatsappNumber, "919876543210");

  return (
    <article className="group bg-white rounded-2xl border border-[#EEDCC9] shadow-[0_2px_10px_rgba(31,29,27,0.03)] hover:shadow-[0_10px_28px_rgba(200,67,10,0.09)] hover:border-[#DFC3A6] transition-all duration-200 flex flex-col overflow-hidden">
      <div className="relative">
        <Link
          href={`/products/${product.slug}`}
          aria-label={`View ${product.name}`}
          className="block aspect-[4/3] overflow-hidden"
        >
          <ProductMedia
            product={product}
            className="w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
          />
        </Link>

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pointer-events-none">
          {off > 0 && (
            <span className="rounded-full bg-[#C8430A] text-white px-2.5 py-0.5 text-[11px] font-semibold shadow-sm">
              {off}% OFF
            </span>
          )}
          {product.greenCracker && (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/95 border border-[#BBF7D0] text-[#15803D] px-2 py-0.5 text-[10px] font-semibold">
              <ShieldCheck className="w-3 h-3" /> Green
            </span>
          )}
        </div>

        {/* Wishlist button */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label="Save to wishlist"
          className={`absolute top-3 right-3 h-8 w-8 rounded-full border flex items-center justify-center transition-colors ${
            isWishlisted
              ? "bg-[#FEE2E2] border-[#FECACA] text-[#B91C1C]"
              : "bg-white/90 border-[#EEDCC9] text-[#5C554E] hover:text-[#C8430A]"
          }`}
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? "fill-current" : ""}`} />
        </button>
      </div>

      <div className="p-4 flex-1 flex flex-col">
        {/* SKU & Stock Row */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="inline-block rounded-full bg-[#FEF3C7] text-[#92400E] px-2.5 py-0.5 text-[11px] font-semibold tracking-wide">
            {product.sku}
          </span>
          {product.stock === 0 ? (
            <span className="text-[11px] font-semibold text-[#991B1B]">Out of Stock</span>
          ) : isLowStock ? (
            <span className="text-[11px] font-semibold text-[#B45309]">
              Only {product.stock} left
            </span>
          ) : (
            <span className="text-[11px] font-medium text-[#15803D]">In Stock</span>
          )}
        </div>

        <Link href={`/products/${product.slug}`} className="group-hover:text-[#C8430A] transition-colors inline-flex items-center min-h-6">
          {headingLevel === "h3" ? (
            <h3 className="font-bold text-[#1F1D1B] text-[15px] leading-snug line-clamp-1">
              {product.name}
            </h3>
          ) : (
            <h2 className="font-bold text-[#1F1D1B] text-[15px] leading-snug line-clamp-1">
              {product.name}
            </h2>
          )}
        </Link>

        <p className="text-[13px] text-[#5C554E] mt-1 line-clamp-2 min-h-[36px]">
          {product.shortDesc}
        </p>

        {/* Pack Info & Pricing */}
        <div className="mt-3 pt-3 border-t border-[#F3E5D5] flex items-end justify-between gap-2">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-extrabold text-[#1F1D1B]">
                {formatINR(product.price)}
              </span>
              {product.mrp > product.price && (
                <span className="text-xs text-[#8C8278] line-through">
                  {formatINR(product.mrp)}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#5C554E]">{product.packContents}</p>
          </div>
          {!compact && (
            <Link
              href={`/products/${product.slug}`}
              className="text-xs font-semibold text-[#C8430A] hover:underline whitespace-nowrap min-h-6 inline-flex items-center"
            >
              View Details →
            </Link>
          )}
        </div>

        {/* Actions */}
        <div className="mt-3.5 flex items-center gap-2">
          <button
            type="button"
            disabled={product.stock === 0}
            onClick={() => addToCart(product.id, 1)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:bg-[#E5D5C5] text-white text-xs font-semibold py-2.5 px-3 transition-colors cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Add to Cart
          </button>

          <button
            type="button"
            onClick={() => addToEnquiry(product.id)}
            title={inEnquiry ? "Added to Bulk Enquiry" : "Add to Bulk Enquiry"}
            className={`inline-flex items-center justify-center gap-1 rounded-xl border text-xs font-semibold py-2.5 px-2.5 transition-colors cursor-pointer ${
              inEnquiry
                ? "bg-[#FEECE2] border-[#C8430A] text-[#C8430A]"
                : "bg-white border-[#EEDCC9] text-[#5C554E] hover:border-[#C8430A] hover:text-[#C8430A]"
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{inEnquiry ? "Listed" : "+ Enquiry"}</span>
          </button>

          <a
            href={`https://wa.me/${waNumber}?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={trackWhatsappClick}
            aria-label={`WhatsApp enquiry for ${product.name}`}
            className="inline-flex items-center justify-center h-9 w-9 shrink-0 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
          </a>
        </div>
      </div>
    </article>
  );
}
