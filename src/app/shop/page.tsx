"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as Checkbox from "@radix-ui/react-checkbox";
import { Check, Search, SlidersHorizontal, ChevronRight } from "lucide-react";
import { type CategorySlug } from "@/data/store";
import { useStore } from "@/context/StoreContext";
import { ProductCard } from "@/components/ProductCard";

function ShopContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlCat = searchParams.get("category") as CategorySlug | null;

  const { products, categories } = useStore();
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc" | "newest">(
    "featured"
  );
  // null means "all live categories selected" so newly added admin categories appear automatically
  const [catSelection, setCatSelection] = useState<{
    baseUrlCat: CategorySlug | null;
    cats: CategorySlug[] | null;
  }>(() => ({
    baseUrlCat: urlCat,
    cats: urlCat ? [urlCat] : null,
  }));
  const selectedCats = useMemo(
    () =>
      catSelection.baseUrlCat === urlCat
        ? catSelection.cats
        : urlCat
          ? [urlCat]
          : null,
    [catSelection, urlCat]
  );
  const [pesoOnly, setPesoOnly] = useState(true);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  const perPage = 8;

  const catalogMaxPrice = useMemo(() => {
    const highest = Math.max(
      0,
      ...products.filter((p) => p.status === "Published").map((p) => p.price)
    );
    return Math.max(3000, Math.ceil(highest / 500) * 500);
  }, [products]);
  const effectiveMaxPrice = maxPrice ?? catalogMaxPrice;

  const effectiveSelectedCats = useMemo(
    () => selectedCats ?? categories.map((c) => c.slug),
    [selectedCats, categories]
  );

  const toggleCategory = (slug: CategorySlug) => {
    setPage(1);
    const current = selectedCats ?? categories.map((c) => c.slug);
    const next = current.includes(slug)
      ? current.filter((c) => c !== slug)
      : [...current, slug];
    setCatSelection({ baseUrlCat: urlCat, cats: next });
  };

  const resetFilters = () => {
    setSearch("");
    setCatSelection({ baseUrlCat: null, cats: null });
    setPesoOnly(true);
    setInStockOnly(false);
    setMaxPrice(null);
    setPage(1);
    if (urlCat) {
      router.replace("/shop");
    }
  };

  const filtered = useMemo(() => {
    let list = products.filter((p) => p.status === "Published");
    if (effectiveSelectedCats.length > 0) {
      list = list.filter((p) => effectiveSelectedCats.includes(p.categorySlug));
    } else {
      list = [];
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
      );
    }
    if (pesoOnly) list = list.filter((p) => p.pesoCompliant);
    if (inStockOnly) list = list.filter((p) => p.stock > 0);
    list = list.filter((p) => p.price <= effectiveMaxPrice);

    if (sortBy === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
    if (sortBy === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
    if (sortBy === "featured") list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
    if (sortBy === "newest") list = [...list].reverse();
    return list;
  }, [products, effectiveSelectedCats, search, pesoOnly, inStockOnly, effectiveMaxPrice, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * perPage, currentPage * perPage);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#5C554E] mb-4">
        <Link href="/" className="hover:text-[#C8430A]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-semibold text-[#1F1D1B]">Shop &amp; Product Catalogue</span>
      </nav>

      {/* Header + Search + Sort */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
            Our Product Catalogue
          </h1>
          <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
            {filtered.length} compliance-reviewed Sivakasi fireworks items • Direct online cart &amp;
            bulk enquiry
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-[#8C8278] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              aria-label="Search products by name, SKU, or category"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, SKU, or category..."
              className="w-full rounded-xl border border-[#EEDCC9] bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#1F1D1B] placeholder:text-[#8C8278] focus:outline-none focus:border-[#C8430A]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as typeof sortBy);
              setPage(1);
            }}
            aria-label="Sort products"
            className="rounded-xl border border-[#EEDCC9] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1F1D1B] focus:outline-none focus:border-[#C8430A]"
          >
            <option value="featured">Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="newest">Newest Stock</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Filter Sidebar */}
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-6">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-sm text-[#1F1D1B]">
              <SlidersHorizontal className="w-4 h-4 text-[#C8430A]" /> Filters
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-[#C8430A] hover:underline cursor-pointer min-h-6 px-1.5"
            >
              Reset
            </button>
          </div>

          {/* Categories */}
          <div>
            <p className="text-xs font-bold text-[#1F1D1B] mb-3">Category</p>
            <div className="space-y-2">
              {categories.map((cat) => {
                const checked = effectiveSelectedCats.includes(cat.slug);
                return (
                  <label
                    key={cat.slug}
                    htmlFor={`cat-${cat.slug}`}
                    className="flex items-center gap-2.5 text-sm text-[#1F1D1B] cursor-pointer min-h-6"
                  >
                    <Checkbox.Root
                      id={`cat-${cat.slug}`}
                      aria-label={cat.name}
                      checked={checked}
                      onCheckedChange={() => toggleCategory(cat.slug)}
                      className="h-6 w-6 p-0.5 rounded-full border border-[#C8430A] flex items-center justify-center data-[state=checked]:bg-[#C8430A] text-white"
                    >
                      <Checkbox.Indicator>
                        <Check className="w-3 h-3" />
                      </Checkbox.Indicator>
                    </Checkbox.Root>
                    <span className="text-xs font-medium">{cat.name}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Max Price Range */}
          <div className="pt-4 border-t border-[#F3E5D5]">
            <div className="flex justify-between text-xs font-bold mb-2">
              <span>Max Price</span>
              <span className="text-[#C8430A]">₹{effectiveMaxPrice}</span>
            </div>
            <input
              type="range"
              aria-label="Maximum price in rupees"
              min={100}
              max={catalogMaxPrice}
              step={100}
              value={effectiveMaxPrice}
              onChange={(e) => {
                setMaxPrice(Number(e.target.value));
                setPage(1);
              }}
              className="w-full min-h-6 accent-[#C8430A]"
            />
          </div>

          {/* Compliance & Availability */}
          <div className="pt-4 border-t border-[#F3E5D5] space-y-2">
            <p className="text-xs font-bold text-[#1F1D1B]">Compliance &amp; Stock</p>
            <label htmlFor="filter-peso" className="flex items-center gap-2.5 text-xs font-medium cursor-pointer min-h-6">
              <Checkbox.Root
                id="filter-peso"
                aria-label="PESO and Green Approved"
                checked={pesoOnly}
                onCheckedChange={(v) => {
                  setPage(1);
                  setPesoOnly(Boolean(v));
                }}
                className="h-6 w-6 p-0.5 rounded-full border border-[#C8430A] flex items-center justify-center data-[state=checked]:bg-[#C8430A] text-white"
              >
                <Checkbox.Indicator>
                  <Check className="w-3 h-3" />
                </Checkbox.Indicator>
              </Checkbox.Root>
              <span>PESO &amp; Green Approved</span>
            </label>
            <label htmlFor="filter-instock" className="flex items-center gap-2.5 text-xs font-medium cursor-pointer min-h-6">
              <Checkbox.Root
                id="filter-instock"
                aria-label="In-Stock Only"
                checked={inStockOnly}
                onCheckedChange={(v) => {
                  setPage(1);
                  setInStockOnly(Boolean(v));
                }}
                className="h-6 w-6 p-0.5 rounded-full border border-[#C8430A] flex items-center justify-center data-[state=checked]:bg-[#C8430A] text-white"
              >
                <Checkbox.Indicator>
                  <Check className="w-3 h-3" />
                </Checkbox.Indicator>
              </Checkbox.Root>
              <span>In-Stock Only</span>
            </label>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9 space-y-6">
          {paginated.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#EEDCC9] p-12 text-center">
              <p className="font-bold text-[#1F1D1B]">No matching products found</p>
              <p className="text-xs text-[#5C554E] mt-1">
                Try adjusting your category filters or increasing the price limit.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-xl bg-[#C8430A] text-white text-xs font-bold px-4 py-2.5"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {paginated.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}

          {/* Pagination */}
          <div className="flex items-center justify-between pt-2">
            <span className="text-xs text-[#5C554E]">
              Page {currentPage} of {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage(Math.max(1, currentPage - 1))}
                className="rounded-lg border border-[#EEDCC9] bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                Prev
              </button>
              {Array.from({ length: totalPages }).map((_, idx) => {
                const n = idx + 1;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPage(n)}
                    className={`h-8 w-8 rounded-lg text-xs font-bold ${
                      currentPage === n
                        ? "bg-[#C8430A] text-white"
                        : "bg-white border border-[#EEDCC9] text-[#1F1D1B]"
                    }`}
                  >
                    {n}
                  </button>
                );
              })}
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                className="rounded-lg border border-[#EEDCC9] bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto p-8 text-sm">Loading shop...</div>}>
      <ShopContent />
    </Suspense>
  );
}
