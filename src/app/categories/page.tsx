"use client";

import React from "react";
import Link from "next/link";
import { useStore } from "@/context/StoreContext";
import { ProductArtwork } from "@/components/FestiveArtwork";
import { formatINR } from "@/lib/utils";

export default function CategoriesPage() {
  const { categories, products, showroom } = useStore();
  const variants = ["gold", "crimson", "terracotta", "emerald", "indigo", "amber"] as const;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-[#1F1D1B]">Fireworks Categories</h1>
        <p className="text-sm text-[#5C554E] mt-1">
          Select a category to browse PESO-approved products, factory-direct prices, and pack
          specifications.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {categories.map((cat, idx) => {
          const catProducts = products.filter(
            (p) => p.categorySlug === cat.slug && p.status === "Published"
          );
          const minPrice =
            catProducts.length > 0
              ? Math.min(...catProducts.map((p) => p.price))
              : cat.startingPrice;

          return (
            <div
              key={cat.slug}
              className="bg-white rounded-2xl border border-[#EEDCC9] p-5 flex flex-col justify-between hover:shadow-md transition-shadow"
            >
              <div>
                <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#F3E5D5] mb-4 relative">
                  {cat.imageUrl ? (
                    <>
                      <img
                        src={cat.imageUrl}
                        alt={cat.name}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute top-3 left-3 rounded-full bg-white/90 border border-[#EEDCC9] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F1D1B]">
                        {catProducts.length} Items
                      </span>
                    </>
                  ) : (
                    <ProductArtwork
                      categorySlug={cat.slug}
                      variant={variants[idx % variants.length]}
                      badgeText={`${catProducts.length} Items`}
                    />
                  )}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold text-[#1F1D1B]">{cat.name}</h2>
                  {showroom.showPrices !== false && (
                    <span className="text-xs font-bold text-[#C8430A]">
                      From {formatINR(minPrice)}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#5C554E] mt-1.5 leading-relaxed">{cat.description}</p>
              </div>

              <Link
                href={`/shop?category=${cat.slug}`}
                className="mt-5 block w-full text-center rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white font-bold text-xs py-3 transition-colors"
              >
                {cat.ctaLabel}
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}
