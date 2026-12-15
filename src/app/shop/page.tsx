"use client";

import React, { Suspense, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as Checkbox from "@radix-ui/react-checkbox";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Check,
  Search,
  SlidersHorizontal,
  ChevronRight,
  X,
  ShoppingBag,
  ClipboardList,
  ShieldCheck,
  Star,
  Plus,
  Minus,
  GitCompareArrows,
} from "lucide-react";
import { type CategorySlug, type Product } from "@/data/store";
import { useStore } from "@/context/StoreContext";
import { ProductCard } from "@/components/ProductCard";
import { ProductMedia } from "@/components/FestiveArtwork";
import { discountPercent, formatINR, getEffectiveUnitPrice } from "@/lib/utils";

type SortOption =
  | "featured"
  | "price-asc"
  | "price-desc"
  | "discount-desc"
  | "rating-desc"
  | "newest";

const VALID_SORTS = new Set<SortOption>([
  "featured",
  "price-asc",
  "price-desc",
  "discount-desc",
  "rating-desc",
  "newest",
]);

function parseCategoryParam(raw: string | null): CategorySlug[] | null {
  if (!raw) return null;
  const parts = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean) as CategorySlug[];
  return parts.length > 0 ? parts : null;
}

function ShopContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlCatRaw = searchParams.get("category");
  const urlCatParsed = useMemo(() => parseCategoryParam(urlCatRaw), [urlCatRaw]);

  const {
    products,
    categories,
    showroom,
    wishlistIds,
    enquiryIds,
    addToCart,
    toggleEnquiryItem,
    showToast,
  } = useStore();

  const [search, setSearch] = useState(() => searchParams.get("q") || "");
  const [sortBy, setSortBy] = useState<SortOption>(() => {
    const s = searchParams.get("sort") as SortOption | null;
    return s && VALID_SORTS.has(s) ? s : "featured";
  });

  // null means "all live categories selected" so newly added admin categories appear automatically
  const [catSelection, setCatSelection] = useState<{
    baseUrlCat: string | null;
    cats: CategorySlug[] | null;
  }>(() => ({
    baseUrlCat: urlCatRaw,
    cats: urlCatParsed,
  }));
  const selectedCats = useMemo(
    () =>
      catSelection.baseUrlCat === urlCatRaw ? catSelection.cats : urlCatParsed,
    [catSelection, urlCatRaw, urlCatParsed]
  );

  const [soundFilter, setSoundFilter] = useState(() => searchParams.get("sound") || "all");
  const [ageFilter, setAgeFilter] = useState(() => searchParams.get("age") || "all");
  const [pesoOnly, setPesoOnly] = useState(() => searchParams.get("peso") === "1");
  const [greenOnly, setGreenOnly] = useState(() => searchParams.get("green") === "1");
  const [inStockOnly, setInStockOnly] = useState(() => searchParams.get("instock") === "1");
  const [discountedOnly, setDiscountedOnly] = useState(() => searchParams.get("sale") === "1");
  const [bulkOnly, setBulkOnly] = useState(() => searchParams.get("bulk") === "1");
  const [wishlistOnly, setWishlistOnly] = useState(() => searchParams.get("wishlist") === "1");
  const [maxPrice, setMaxPrice] = useState<number | null>(() => {
    const mp = Number(searchParams.get("maxPrice"));
    return Number.isFinite(mp) && mp >= 50 ? mp : null;
  });
  const [page, setPage] = useState(() => {
    const p = Number(searchParams.get("page"));
    return Number.isInteger(p) && p >= 1 ? p : 1;
  });

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [quickQty, setQuickQty] = useState(1);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const perPage = 9;
  const gridTopRef = useRef<HTMLDivElement>(null);

  const publishedProducts = useMemo(
    () => products.filter((p) => p.status === "Published"),
    [products]
  );

  const soundOptions = useMemo(
    () =>
      Array.from(
        new Set(publishedProducts.map((p) => p.soundProfile.trim()).filter(Boolean))
      ).sort(),
    [publishedProducts]
  );

  const ageOptions = useMemo(
    () =>
      Array.from(
        new Set(publishedProducts.map((p) => p.recommendedAge.trim()).filter(Boolean))
      ).sort(),
    [publishedProducts]
  );

  const catalogMaxPrice = useMemo(() => {
    const highest = Math.max(0, ...publishedProducts.map((p) => p.price));
    return Math.max(3000, Math.ceil(highest / 500) * 500);
  }, [publishedProducts]);
  const effectiveMaxPrice = maxPrice ?? catalogMaxPrice;

  const effectiveSelectedCats = useMemo(
    () => selectedCats ?? categories.map((c) => c.slug),
    [selectedCats, categories]
  );

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of publishedProducts) {
      map.set(p.categorySlug, (map.get(p.categorySlug) ?? 0) + 1);
    }
    return map;
  }, [publishedProducts]);

  const syncUrl = (overrides: {
    q?: string;
    cats?: CategorySlug[] | null;
    sort?: SortOption;
    page?: number;
    maxPrice?: number | null;
    sound?: string;
    age?: string;
    peso?: boolean;
    green?: boolean;
    instock?: boolean;
    sale?: boolean;
    bulk?: boolean;
    wishlist?: boolean;
  }) => {
    const nextQ = overrides.q !== undefined ? overrides.q : search;
    const nextCats = overrides.cats !== undefined ? overrides.cats : selectedCats;
    const nextSort = overrides.sort !== undefined ? overrides.sort : sortBy;
    const nextPage = overrides.page !== undefined ? overrides.page : page;
    const nextMaxPrice =
      overrides.maxPrice !== undefined ? overrides.maxPrice : maxPrice;
    const nextSound = overrides.sound !== undefined ? overrides.sound : soundFilter;
    const nextAge = overrides.age !== undefined ? overrides.age : ageFilter;
    const nextPeso = overrides.peso !== undefined ? overrides.peso : pesoOnly;
    const nextGreen = overrides.green !== undefined ? overrides.green : greenOnly;
    const nextInstock =
      overrides.instock !== undefined ? overrides.instock : inStockOnly;
    const nextSale = overrides.sale !== undefined ? overrides.sale : discountedOnly;
    const nextBulk = overrides.bulk !== undefined ? overrides.bulk : bulkOnly;
    const nextWishlist =
      overrides.wishlist !== undefined ? overrides.wishlist : wishlistOnly;

    const params = new URLSearchParams();
    if (nextQ.trim()) params.set("q", nextQ.trim());
    if (nextCats && nextCats.length > 0 && nextCats.length < categories.length) {
      params.set("category", nextCats.join(","));
    }
    if (nextSort !== "featured") params.set("sort", nextSort);
    if (nextPage > 1) params.set("page", String(nextPage));
    if (nextMaxPrice !== null && nextMaxPrice < catalogMaxPrice) {
      params.set("maxPrice", String(nextMaxPrice));
    }
    if (nextSound !== "all") params.set("sound", nextSound);
    if (nextAge !== "all") params.set("age", nextAge);
    if (nextPeso) params.set("peso", "1");
    if (nextGreen) params.set("green", "1");
    if (nextInstock) params.set("instock", "1");
    if (nextSale) params.set("sale", "1");
    if (nextBulk) params.set("bulk", "1");
    if (nextWishlist) params.set("wishlist", "1");

    const qs = params.toString();
    router.replace(qs ? `/shop?${qs}` : "/shop", { scroll: false });
    return qs ? nextCats?.join(",") ?? null : null;
  };

  const applyCategoryList = (nextCats: CategorySlug[] | null) => {
    setPage(1);
    const nextBaseUrlCat =
      nextCats && nextCats.length > 0 && nextCats.length < categories.length
        ? nextCats.join(",")
        : null;
    setCatSelection({ baseUrlCat: nextBaseUrlCat, cats: nextCats });
    syncUrl({ cats: nextCats, page: 1 });
  };

  const toggleCategory = (slug: CategorySlug) => {
    const current = selectedCats ?? categories.map((c) => c.slug);
    const next = current.includes(slug)
      ? current.filter((c) => c !== slug)
      : [...current, slug];
    if (next.length === categories.length) {
      applyCategoryList(null);
    } else {
      applyCategoryList(next);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setSortBy("featured");
    setCatSelection({ baseUrlCat: null, cats: null });
    setSoundFilter("all");
    setAgeFilter("all");
    setPesoOnly(false);
    setGreenOnly(false);
    setInStockOnly(false);
    setDiscountedOnly(false);
    setBulkOnly(false);
    setWishlistOnly(false);
    setMaxPrice(null);
    setPage(1);
    router.replace("/shop", { scroll: false });
  };

  const filtered = useMemo(() => {
    let list = publishedProducts;
    if (effectiveSelectedCats.length > 0) {
      list = list.filter((p) => effectiveSelectedCats.includes(p.categorySlug));
    } else {
      list = [];
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.shortDesc.toLowerCase().includes(q) ||
          p.manufacturer.toLowerCase().includes(q) ||
          p.soundProfile.toLowerCase().includes(q)
      );
    }
    if (soundFilter !== "all") {
      list = list.filter((p) => p.soundProfile.trim() === soundFilter);
    }
    if (ageFilter !== "all") {
      list = list.filter((p) => p.recommendedAge.trim() === ageFilter);
    }
    if (pesoOnly) list = list.filter((p) => p.pesoCompliant);
    if (greenOnly) list = list.filter((p) => p.greenCracker);
    if (inStockOnly) list = list.filter((p) => p.stock > 0);
    if (discountedOnly) list = list.filter((p) => p.mrp > p.price);
    if (bulkOnly) list = list.filter((p) => (p.bulkTiers?.length ?? 0) > 1);
    if (wishlistOnly) list = list.filter((p) => wishlistIds.includes(p.id));
    list = list.filter((p) => p.price <= effectiveMaxPrice);

    if (sortBy === "price-asc") list = [...list].sort((a, b) => a.price - b.price);
    if (sortBy === "price-desc") list = [...list].sort((a, b) => b.price - a.price);
    if (sortBy === "discount-desc") {
      list = [...list].sort(
        (a, b) => discountPercent(b.mrp, b.price) - discountPercent(a.mrp, a.price)
      );
    }
    if (sortBy === "rating-desc") {
      list = [...list].sort((a, b) => b.rating - a.rating);
    }
    if (sortBy === "featured") {
      list = [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
    }
    if (sortBy === "newest") list = [...list].reverse();
    return list;
  }, [
    publishedProducts,
    effectiveSelectedCats,
    search,
    soundFilter,
    ageFilter,
    pesoOnly,
    greenOnly,
    inStockOnly,
    discountedOnly,
    bulkOnly,
    wishlistOnly,
    wishlistIds,
    effectiveMaxPrice,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * perPage;
  const paginated = filtered.slice(startIdx, startIdx + perPage);

  const activeFilterCount =
    (selectedCats !== null && selectedCats.length < categories.length ? 1 : 0) +
    (maxPrice !== null && maxPrice < catalogMaxPrice ? 1 : 0) +
    (soundFilter !== "all" ? 1 : 0) +
    (ageFilter !== "all" ? 1 : 0) +
    (pesoOnly ? 1 : 0) +
    (greenOnly ? 1 : 0) +
    (inStockOnly ? 1 : 0) +
    (discountedOnly ? 1 : 0) +
    (bulkOnly ? 1 : 0) +
    (wishlistOnly ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    syncUrl({ page: nextPage });
    gridTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const openQuickView = (product: Product) => {
    setQuickViewProduct(product);
    setQuickQty(1);
  };

  const toggleCompareProduct = (product: Product) => {
    setCompareIds((prev) => {
      if (prev.includes(product.id)) {
        return prev.filter((id) => id !== product.id);
      }
      if (prev.length >= 3) {
        showToast("You can compare up to 3 products at once.");
        return prev;
      }
      return [...prev, product.id];
    });
  };

  const compareProducts = useMemo(
    () =>
      compareIds
        .map((id) => publishedProducts.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p)),
    [compareIds, publishedProducts]
  );

  const quickUnitPrice = quickViewProduct
    ? getEffectiveUnitPrice(quickViewProduct, quickQty)
    : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#5C554E] mb-4">
        <Link href="/" className="hover:text-[#C8430A]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-semibold text-[#1F1D1B]">Shop &amp; Product Catalogue</span>
      </nav>

      {/* Header + Search + Sort */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
            Our Product Catalogue
          </h1>
          <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
            {filtered.length} Sivakasi fireworks item{filtered.length === 1 ? "" : "s"} • Direct
            online cart &amp; bulk enquiry
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 w-full lg:w-auto">
          <search className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-[#8C8278] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search products by name, SKU, category, or sound"
              value={search}
              onChange={(e) => {
                const next = e.target.value;
                setSearch(next);
                setPage(1);
                syncUrl({ q: next, page: 1 });
              }}
              placeholder="Search name, SKU, sound..."
              className="w-full rounded-xl border border-[#EEDCC9] bg-white pl-10 pr-8 py-2.5 text-sm text-[#1F1D1B] placeholder:text-[#8C8278] focus:outline-none focus:border-[#C8430A]"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                  syncUrl({ q: "", page: 1 });
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8C8278] hover:text-[#1F1D1B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </search>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              aria-expanded={mobileFiltersOpen}
              className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-white px-3.5 py-2.5 text-xs font-bold text-[#1F1D1B] cursor-pointer"
            >
              <SlidersHorizontal className="w-4 h-4 text-[#C8430A]" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </button>

            <select
              value={sortBy}
              onChange={(e) => {
                const next = e.target.value as SortOption;
                setSortBy(next);
                setPage(1);
                syncUrl({ sort: next, page: 1 });
              }}
              aria-label="Sort products"
              className="flex-1 sm:flex-initial rounded-xl border border-[#EEDCC9] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1F1D1B] focus:outline-none focus:border-[#C8430A]"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="discount-desc">Highest Discount (%)</option>
              <option value="rating-desc">Top Rated</option>
              <option value="newest">Newest Stock</option>
            </select>
          </div>
        </div>
      </div>

      {/* Quick Category Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-5">
        <button
          type="button"
          onClick={() => applyCategoryList(null)}
          className={`rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
            selectedCats === null || selectedCats.length === categories.length
              ? "bg-[#C8430A] text-white"
              : "bg-white border border-[#EEDCC9] text-[#5C554E] hover:border-[#C8430A]"
          }`}
        >
          All Crackers ({publishedProducts.length})
        </button>
        {categories.map((cat) => {
          const isOnlySelected =
            selectedCats?.length === 1 && selectedCats[0] === cat.slug;
          const count = categoryCounts.get(cat.slug) ?? 0;
          return (
            <button
              key={cat.slug}
              type="button"
              onClick={() =>
                isOnlySelected ? applyCategoryList(null) : applyCategoryList([cat.slug])
              }
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                isOnlySelected
                  ? "bg-[#C8430A] text-white"
                  : "bg-white border border-[#EEDCC9] text-[#5C554E] hover:border-[#C8430A]"
              }`}
            >
              {cat.shortName || cat.name} ({count})
            </button>
          );
        })}
      </div>

      <div ref={gridTopRef} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Filter Sidebar */}
        <aside
          className={`${
            mobileFiltersOpen ? "block" : "hidden"
          } lg:block lg:col-span-3 bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-6`}
        >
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
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-[#1F1D1B]">Category</p>
              <div className="flex items-center gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => applyCategoryList(null)}
                  className="font-semibold text-[#C8430A] hover:underline cursor-pointer"
                >
                  All
                </button>
                <span className="text-[#EEDCC9]">|</span>
                <button
                  type="button"
                  onClick={() => applyCategoryList([])}
                  className="font-semibold text-[#5C554E] hover:underline cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="space-y-2">
              {categories.map((cat) => {
                const checked = effectiveSelectedCats.includes(cat.slug);
                const count = categoryCounts.get(cat.slug) ?? 0;
                return (
                  <label
                    key={cat.slug}
                    htmlFor={`cat-${cat.slug}`}
                    className="flex items-center justify-between gap-2 text-sm text-[#1F1D1B] cursor-pointer min-h-6"
                  >
                    <span className="flex items-center gap-2.5">
                      <Checkbox.Root
                        id={`cat-${cat.slug}`}
                        aria-label={cat.name}
                        checked={checked}
                        onCheckedChange={() => toggleCategory(cat.slug)}
                        className="h-5 w-5 p-0.5 rounded-full border border-[#C8430A] flex items-center justify-center data-[state=checked]:bg-[#C8430A] text-white shrink-0"
                      >
                        <Checkbox.Indicator>
                          <Check className="w-3 h-3" />
                        </Checkbox.Indicator>
                      </Checkbox.Root>
                      <span className="text-xs font-medium">{cat.name}</span>
                    </span>
                    <span className="text-[11px] text-[#8C8278]">{count}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Max Price Range */}
          <div className="pt-4 border-t border-[#F3E5D5]">
            <div className="flex justify-between text-xs font-bold mb-2">
              <span>Max Price</span>
              <span className="text-[#C8430A]">{formatINR(effectiveMaxPrice)}</span>
            </div>
            <input
              type="range"
              aria-label="Maximum price in rupees"
              min={50}
              max={catalogMaxPrice}
              step={50}
              value={effectiveMaxPrice}
              onChange={(e) => {
                const val = Number(e.target.value);
                setMaxPrice(val);
                setPage(1);
                syncUrl({ maxPrice: val, page: 1 });
              }}
              className="w-full min-h-6 accent-[#C8430A]"
            />
          </div>

          {/* Sound Profile & Age Group */}
          {(soundOptions.length > 0 || ageOptions.length > 0) && (
            <div className="pt-4 border-t border-[#F3E5D5] space-y-3">
              {soundOptions.length > 0 && (
                <div>
                  <label htmlFor="filter-sound" className="block text-xs font-bold text-[#1F1D1B] mb-1.5">
                    Sound Profile
                  </label>
                  <select
                    id="filter-sound"
                    value={soundFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSoundFilter(val);
                      setPage(1);
                      syncUrl({ sound: val, page: 1 });
                    }}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs font-semibold text-[#1F1D1B]"
                  >
                    <option value="all">All Sound Levels</option>
                    {soundOptions.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {ageOptions.length > 0 && (
                <div>
                  <label htmlFor="filter-age" className="block text-xs font-bold text-[#1F1D1B] mb-1.5">
                    Age Recommendation
                  </label>
                  <select
                    id="filter-age"
                    value={ageFilter}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAgeFilter(val);
                      setPage(1);
                      syncUrl({ age: val, page: 1 });
                    }}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs font-semibold text-[#1F1D1B]"
                  >
                    <option value="all">All Ages</option>
                    {ageOptions.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Compliance, Offers & Availability */}
          <div className="pt-4 border-t border-[#F3E5D5] space-y-2">
            <p className="text-xs font-bold text-[#1F1D1B]">Compliance &amp; Availability</p>
            <label htmlFor="filter-peso" className="flex items-center gap-2.5 text-xs font-medium cursor-pointer min-h-6">
              <Checkbox.Root
                id="filter-peso"
                aria-label="PESO Approved Only"
                checked={pesoOnly}
                onCheckedChange={(v) => {
                  const next = Boolean(v);
                  setPage(1);
                  setPesoOnly(next);
                  syncUrl({ peso: next, page: 1 });
                }}
                className="h-5 w-5 p-0.5 rounded-full border border-[#C8430A] flex items-center justify-center data-[state=checked]:bg-[#C8430A] text-white shrink-0"
              >
                <Checkbox.Indicator>
                  <Check className="w-3 h-3" />
                </Checkbox.Indicator>
              </Checkbox.Root>
              <span>PESO Approved Only</span>
            </label>

            <label htmlFor="filter-green" className="flex items-center gap-2.5 text-xs font-medium cursor-pointer min-h-6">
              <Checkbox.Root
                id="filter-green"
                aria-label="NEERI Green Crackers"
                checked={greenOnly}
                onCheckedChange={(v) => {
                  const next = Boolean(v);
                  setPage(1);
                  setGreenOnly(next);
                  syncUrl({ green: next, page: 1 });
                }}
                className="h-5 w-5 p-0.5 rounded-full border border-[#C8430A] flex items-center justify-center data-[state=checked]:bg-[#C8430A] text-white shrink-0"
              >
                <Checkbox.Indicator>
                  <Check className="w-3 h-3" />
                </Checkbox.Indicator>
              </Checkbox.Root>
              <span>NEERI Green Crackers</span>
            </label>

            <label htmlFor="filter-instock" className="flex items-center gap-2.5 text-xs font-medium cursor-pointer min-h-6">
              <Checkbox.Root
                id="filter-instock"
                aria-label="In-Stock Only"
                checked={inStockOnly}
                onCheckedChange={(v) => {
                  const next = Boolean(v);
                  setPage(1);
                  setInStockOnly(next);
                  syncUrl({ instock: next, page: 1 });
                }}
                className="h-5 w-5 p-0.5 rounded-full border border-[#C8430A] flex items-center justify-center data-[state=checked]:bg-[#C8430A] text-white shrink-0"
              >
                <Checkbox.Indicator>
                  <Check className="w-3 h-3" />
                </Checkbox.Indicator>
              </Checkbox.Root>
              <span>In-Stock Only</span>
            </label>

            <label htmlFor="filter-discount" className="flex items-center gap-2.5 text-xs font-medium cursor-pointer min-h-6">
              <Checkbox.Root
                id="filter-discount"
                aria-label="On Sale / Discounted"
                checked={discountedOnly}
                onCheckedChange={(v) => {
                  const next = Boolean(v);
                  setPage(1);
                  setDiscountedOnly(next);
                  syncUrl({ sale: next, page: 1 });
                }}
                className="h-5 w-5 p-0.5 rounded-full border border-[#C8430A] flex items-center justify-center data-[state=checked]:bg-[#C8430A] text-white shrink-0"
              >
                <Checkbox.Indicator>
                  <Check className="w-3 h-3" />
                </Checkbox.Indicator>
              </Checkbox.Root>
              <span>On Sale / Discounted</span>
            </label>

            <label htmlFor="filter-bulk" className="flex items-center gap-2.5 text-xs font-medium cursor-pointer min-h-6">
              <Checkbox.Root
                id="filter-bulk"
                aria-label="Bulk Tier Pricing"
                checked={bulkOnly}
                onCheckedChange={(v) => {
                  const next = Boolean(v);
                  setPage(1);
                  setBulkOnly(next);
                  syncUrl({ bulk: next, page: 1 });
                }}
                className="h-5 w-5 p-0.5 rounded-full border border-[#C8430A] flex items-center justify-center data-[state=checked]:bg-[#C8430A] text-white shrink-0"
              >
                <Checkbox.Indicator>
                  <Check className="w-3 h-3" />
                </Checkbox.Indicator>
              </Checkbox.Root>
              <span>Bulk Tier Discounts</span>
            </label>

            <label htmlFor="filter-wishlist" className="flex items-center gap-2.5 text-xs font-medium cursor-pointer min-h-6">
              <Checkbox.Root
                id="filter-wishlist"
                aria-label="Saved Wishlist"
                checked={wishlistOnly}
                onCheckedChange={(v) => {
                  const next = Boolean(v);
                  setPage(1);
                  setWishlistOnly(next);
                  syncUrl({ wishlist: next, page: 1 });
                }}
                className="h-5 w-5 p-0.5 rounded-full border border-[#C8430A] flex items-center justify-center data-[state=checked]:bg-[#C8430A] text-white shrink-0"
              >
                <Checkbox.Indicator>
                  <Check className="w-3 h-3" />
                </Checkbox.Indicator>
              </Checkbox.Root>
              <span>Saved Wishlist ({wishlistIds.length})</span>
            </label>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9 space-y-5">
          {/* Active Filter Chips */}
          {activeFilterCount > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {search.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                    syncUrl({ q: "", page: 1 });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FEECE2] text-[#C8430A] px-3 py-1 font-semibold cursor-pointer"
                >
                  Search: &ldquo;{search.trim()}&rdquo; <X className="w-3 h-3" />
                </button>
              )}
              {maxPrice !== null && maxPrice < catalogMaxPrice && (
                <button
                  type="button"
                  onClick={() => {
                    setMaxPrice(null);
                    setPage(1);
                    syncUrl({ maxPrice: null, page: 1 });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FEECE2] text-[#C8430A] px-3 py-1 font-semibold cursor-pointer"
                >
                  Max {formatINR(maxPrice)} <X className="w-3 h-3" />
                </button>
              )}
              {soundFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => {
                    setSoundFilter("all");
                    setPage(1);
                    syncUrl({ sound: "all", page: 1 });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FEECE2] text-[#C8430A] px-3 py-1 font-semibold cursor-pointer"
                >
                  Sound: {soundFilter} <X className="w-3 h-3" />
                </button>
              )}
              {ageFilter !== "all" && (
                <button
                  type="button"
                  onClick={() => {
                    setAgeFilter("all");
                    setPage(1);
                    syncUrl({ age: "all", page: 1 });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FEECE2] text-[#C8430A] px-3 py-1 font-semibold cursor-pointer"
                >
                  Age: {ageFilter} <X className="w-3 h-3" />
                </button>
              )}
              {pesoOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setPesoOnly(false);
                    setPage(1);
                    syncUrl({ peso: false, page: 1 });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] text-[#15803D] px-3 py-1 font-semibold cursor-pointer"
                >
                  PESO Approved <X className="w-3 h-3" />
                </button>
              )}
              {greenOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setGreenOnly(false);
                    setPage(1);
                    syncUrl({ green: false, page: 1 });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] text-[#15803D] px-3 py-1 font-semibold cursor-pointer"
                >
                  Green Cracker <X className="w-3 h-3" />
                </button>
              )}
              {inStockOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setInStockOnly(false);
                    setPage(1);
                    syncUrl({ instock: false, page: 1 });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FEECE2] text-[#C8430A] px-3 py-1 font-semibold cursor-pointer"
                >
                  In Stock <X className="w-3 h-3" />
                </button>
              )}
              {discountedOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setDiscountedOnly(false);
                    setPage(1);
                    syncUrl({ sale: false, page: 1 });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FEECE2] text-[#C8430A] px-3 py-1 font-semibold cursor-pointer"
                >
                  Discounted <X className="w-3 h-3" />
                </button>
              )}
              {bulkOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setBulkOnly(false);
                    setPage(1);
                    syncUrl({ bulk: false, page: 1 });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FEECE2] text-[#C8430A] px-3 py-1 font-semibold cursor-pointer"
                >
                  Bulk Pricing <X className="w-3 h-3" />
                </button>
              )}
              {wishlistOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setWishlistOnly(false);
                    setPage(1);
                    syncUrl({ wishlist: false, page: 1 });
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] text-[#991B1B] px-3 py-1 font-semibold cursor-pointer"
                >
                  Wishlist <X className="w-3 h-3" />
                </button>
              )}
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-bold text-[#5C554E] hover:text-[#C8430A] underline cursor-pointer ml-1"
              >
                Clear All
              </button>
            </div>
          )}

          {paginated.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#EEDCC9] p-12 text-center">
              <p className="font-bold text-[#1F1D1B]">No matching products found</p>
              <p className="text-xs text-[#5C554E] mt-1">
                Try adjusting your category filters, search term, or price limit.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 rounded-xl bg-[#C8430A] text-white text-xs font-bold px-4 py-2.5 cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {paginated.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onQuickView={openQuickView}
                  isCompared={compareIds.includes(product.id)}
                  onToggleCompare={toggleCompareProduct}
                />
              ))}
            </div>
          )}

          {/* Pagination (hidden when no items) */}
          {filtered.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span className="text-xs text-[#5C554E]">
                Showing {startIdx + 1}–{Math.min(startIdx + perPage, filtered.length)} of{" "}
                {filtered.length} items (Page {currentPage} of {totalPages})
              </span>
              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => handlePageChange(Math.max(1, currentPage - 1))}
                    className="rounded-lg border border-[#EEDCC9] bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Prev
                  </button>
                  {Array.from({ length: totalPages }).map((_, idx) => {
                    const n = idx + 1;
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => handlePageChange(n)}
                        aria-current={currentPage === n ? "page" : undefined}
                        className={`h-8 w-8 rounded-lg text-xs font-bold cursor-pointer ${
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
                    onClick={() => handlePageChange(Math.min(totalPages, currentPage + 1))}
                    className="rounded-lg border border-[#EEDCC9] bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Floating Comparison Bar */}
      {compareProducts.length > 0 && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-30 w-[94vw] max-w-2xl bg-[#1F1D1B] text-white rounded-2xl shadow-2xl border border-[#3F3A36] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-extrabold text-[#FDE68A]">
              <GitCompareArrows className="w-4 h-4" />
              Compare ({compareProducts.length}/3)
            </span>
            {compareProducts.map((cp) => (
              <span
                key={cp.id}
                className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px]"
              >
                <span className="max-w-[110px] truncate">{cp.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${cp.name} from comparison`}
                  onClick={() => toggleCompareProduct(cp)}
                  className="hover:text-[#FDE68A] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-semibold text-white/75 hover:text-white cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white text-xs font-bold px-4 py-2 cursor-pointer"
            >
              Compare Now
            </button>
          </div>
        </div>
      )}

      {/* Product Comparison Modal */}
      <Dialog.Root open={compareOpen} onOpenChange={setCompareOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[95vw] max-w-4xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-[#EEDCC9] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <Dialog.Title className="text-lg font-extrabold text-[#1F1D1B] flex items-center gap-2">
                <GitCompareArrows className="w-5 h-5 text-[#C8430A]" />
                Side-by-Side Fireworks Comparison
              </Dialog.Title>
              <Dialog.Close className="h-8 w-8 rounded-full border border-[#EEDCC9] flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </Dialog.Close>
            </div>

            {compareProducts.length > 0 && (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#EEDCC9]">
                      <th className="py-3 pr-3 font-bold text-[#5C554E] w-36">Feature</th>
                      {compareProducts.map((cp) => (
                        <th key={cp.id} className="py-3 px-3 min-w-[180px] align-top">
                          <Link
                            href={`/products/${cp.slug}`}
                            onClick={() => setCompareOpen(false)}
                            className="font-extrabold text-sm text-[#1F1D1B] hover:text-[#C8430A]"
                          >
                            {cp.name}
                          </Link>
                          <p className="text-[11px] font-normal text-[#5C554E]">{cp.sku}</p>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3E5D5]">
                    <tr>
                      <td className="py-2.5 pr-3 font-bold text-[#5C554E]">Price / MRP</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-2.5 px-3">
                          {showroom.showPrices !== false ? (
                            <>
                              <span className="font-extrabold text-sm text-[#C8430A]">
                                {formatINR(cp.price)}
                              </span>{" "}
                              {cp.mrp > cp.price && (
                                <span className="line-through text-[#8C8278]">
                                  {formatINR(cp.mrp)}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="font-bold text-[#C8430A]">Price on Enquiry</span>
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-bold text-[#5C554E]">Rating</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-2.5 px-3 font-semibold">
                          {cp.rating.toFixed(1)} ★ ({cp.reviewCount})
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-bold text-[#5C554E]">Pack Contents</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-2.5 px-3">{cp.packContents || "—"}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-bold text-[#5C554E]">Burn Duration</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-2.5 px-3">{cp.burnDuration || "—"}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-bold text-[#5C554E]">Sound Profile</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-2.5 px-3">{cp.soundProfile || "—"}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-bold text-[#5C554E]">Age Group</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-2.5 px-3">{cp.recommendedAge || "—"}</td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-bold text-[#5C554E]">Compliance</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-2.5 px-3">
                          {cp.pesoCompliant ? "PESO Approved" : "Standard"}
                          {cp.greenCracker ? " • Green Cracker" : ""}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-bold text-[#5C554E]">Stock</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-2.5 px-3 font-bold">
                          {cp.stock > 0 ? `${cp.stock} boxes` : "Out of stock"}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 pr-3 font-bold text-[#5C554E]">Action</td>
                      {compareProducts.map((cp) => (
                        <td key={cp.id} className="py-3 px-3">
                          {showroom.showPrices !== false ? (
                            <button
                              type="button"
                              disabled={cp.stock === 0}
                              onClick={() => addToCart(cp.id, 1)}
                              className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:bg-[#F3E5D5] disabled:text-[#5C554E] text-white font-bold px-3.5 py-2 cursor-pointer disabled:cursor-not-allowed"
                            >
                              {cp.stock === 0 ? "Out of Stock" : "Add to Cart"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleEnquiryItem(cp.id)}
                              className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white font-bold px-3.5 py-2 cursor-pointer"
                            >
                              {enquiryIds.includes(cp.id) ? "In Enquiry" : "Add to Enquiry"}
                            </button>
                          )}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Quick View Modal */}
      <Dialog.Root
        open={Boolean(quickViewProduct)}
        onOpenChange={(open) => {
          if (!open) setQuickViewProduct(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[94vw] max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-[#EEDCC9] shadow-2xl p-6 space-y-5">
            {quickViewProduct && (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-full bg-[#FEF3C7] text-[#92400E] px-2.5 py-0.5 text-[11px] font-bold">
                      {quickViewProduct.sku} • {quickViewProduct.categoryName}
                    </span>
                    <Dialog.Title className="text-xl font-extrabold text-[#1F1D1B] mt-1">
                      {quickViewProduct.name}
                    </Dialog.Title>
                  </div>
                  <Dialog.Close className="h-8 w-8 rounded-full border border-[#EEDCC9] flex items-center justify-center cursor-pointer shrink-0">
                    <X className="w-4 h-4" />
                  </Dialog.Close>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
                  <div className="sm:col-span-5 aspect-square rounded-2xl overflow-hidden border border-[#EEDCC9]">
                    <ProductMedia product={quickViewProduct} />
                  </div>
                  <div className="sm:col-span-7 space-y-3 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 font-bold text-[#1F1D1B]">
                        <Star className="w-3.5 h-3.5 text-[#D97706] fill-current" />
                        {quickViewProduct.rating.toFixed(1)}
                      </span>
                      <span className="text-[#5C554E]">
                        ({quickViewProduct.reviewCount} reviews)
                      </span>
                      {quickViewProduct.greenCracker && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] text-[#15803D] px-2 py-0.5 text-[10px] font-bold">
                          <ShieldCheck className="w-3 h-3" /> Green Cracker
                        </span>
                      )}
                    </div>

                    <p className="text-[#5C554E] leading-relaxed">
                      {quickViewProduct.overviewBody || quickViewProduct.shortDesc}
                    </p>

                    {showroom.showPrices !== false ? (
                      <div className="flex items-baseline gap-2.5">
                        <span className="text-2xl font-extrabold text-[#C8430A]">
                          {formatINR(quickUnitPrice)}
                        </span>
                        {quickViewProduct.mrp > quickUnitPrice && (
                          <span className="text-sm text-[#8C8278] line-through">
                            {formatINR(quickViewProduct.mrp)}
                          </span>
                        )}
                        <span className="text-[#5C554E]">/ box</span>
                      </div>
                    ) : (
                      <p className="text-sm font-extrabold text-[#C8430A]">
                        Wholesale Rate Available on Enquiry
                      </p>
                    )}

                    <div className="rounded-xl bg-[#FFF7EE] border border-[#F3E5D5] p-3 space-y-1 text-[11px] text-[#5C554E]">
                      <p><strong>Pack:</strong> {quickViewProduct.packContents || "—"}</p>
                      <p><strong>Burn Duration:</strong> {quickViewProduct.burnDuration || "—"}</p>
                      <p><strong>Sound Profile:</strong> {quickViewProduct.soundProfile || "—"}</p>
                      <p>
                        <strong>Availability:</strong>{" "}
                        {quickViewProduct.stock > 0
                          ? `${quickViewProduct.stock} boxes in stock`
                          : "Out of stock"}
                      </p>
                    </div>

                    {showroom.showPrices !== false &&
                      quickViewProduct.bulkTiers &&
                      quickViewProduct.bulkTiers.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {quickViewProduct.bulkTiers.map((tier) => (
                          <span
                            key={tier.minQty}
                            className={`rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                              quickQty >= tier.minQty
                                ? "border-[#C8430A] bg-[#FEECE2] text-[#C8430A]"
                                : "border-[#EEDCC9] bg-white text-[#5C554E]"
                            }`}
                          >
                            {tier.label}: {formatINR(tier.unitPrice)}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-2">
                      {showroom.showPrices !== false && (
                        <>
                          <div className="inline-flex items-center rounded-xl border border-[#EEDCC9] bg-[#FFF7EE]">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => setQuickQty((q) => Math.max(1, q - 1))}
                              className="h-9 w-9 flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-3 font-bold">{quickQty}</span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              disabled={quickQty >= quickViewProduct.stock}
                              onClick={() =>
                                setQuickQty((q) => Math.min(quickViewProduct.stock, q + 1))
                              }
                              className="h-9 w-9 flex items-center justify-center cursor-pointer disabled:opacity-40"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            disabled={quickViewProduct.stock === 0}
                            onClick={() => {
                              addToCart(quickViewProduct.id, quickQty);
                              setQuickViewProduct(null);
                            }}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:bg-[#F3E5D5] disabled:text-[#5C554E] disabled:cursor-not-allowed text-white font-bold py-2.5 px-4 cursor-pointer"
                          >
                            <ShoppingBag className="w-4 h-4" />
                            {quickViewProduct.stock === 0 ? "Out of Stock" : "Add to Cart"}
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleEnquiryItem(quickViewProduct.id)}
                        className={`inline-flex items-center gap-1 rounded-xl border px-3 py-2.5 font-bold cursor-pointer ${
                          showroom.showPrices === false ? "flex-1 justify-center " : ""
                        }${
                          enquiryIds.includes(quickViewProduct.id)
                            ? "bg-[#FEECE2] border-[#C8430A] text-[#C8430A]"
                            : "bg-white border-[#EEDCC9] text-[#5C554E]"
                        }`}
                      >
                        <ClipboardList className="w-4 h-4" />
                        {enquiryIds.includes(quickViewProduct.id) ? "Listed" : "+ Enquiry"}
                      </button>
                    </div>

                    <div className="pt-1">
                      <Link
                        href={`/products/${quickViewProduct.slug}`}
                        className="text-xs font-bold text-[#C8430A] hover:underline"
                      >
                        View Full Specifications &amp; Reviews →
                      </Link>
                    </div>
                  </div>
                </div>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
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
