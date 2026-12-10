"use client";

import React, { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import { ProductArtwork } from "@/components/FestiveArtwork";
import { formatINR } from "@/lib/utils";
import type { Category, CategorySlug } from "@/data/store";

export default function AdminCategoriesPage() {
  const { categories, products, saveCategory, deleteCategory } = useStore();
  const variants = ["gold", "crimson", "terracotta", "emerald", "indigo", "amber"] as const;

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [startingPrice, setStartingPrice] = useState(199);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleEditSelect = (cat: Category) => {
    setErrorMsg(null);
    setName(cat.name);
    setSlug(cat.slug);
    setSlugTouched(true);
    setDescription(cat.description);
    setStartingPrice(cat.startingPrice);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    const res = await saveCategory({
      name: name.trim(),
      slug: (slug.trim() || name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-")) as CategorySlug,
      shortName: name.trim(),
      ctaLabel: `Explore ${name.trim()}`,
      description: description.trim() || `${name.trim()} fireworks collection.`,
      startingPrice,
      productCount: products.filter((p) => p.categorySlug === slug.trim()).length,
    });
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Failed to save category");
      return;
    }
    setName("");
    setSlug("");
    setSlugTouched(false);
    setDescription("");
    setStartingPrice(199);
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
            Categories &amp; Media Library ({categories.length})
          </h1>
          <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
            Add or update storefront categories and view live product counts.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat, idx) => {
            const liveProducts = products.filter((p) => p.categorySlug === cat.slug);
            const minPrice =
              liveProducts.length > 0
                ? Math.min(...liveProducts.map((p) => p.price))
                : cat.startingPrice;

            return (
              <div
                key={cat.slug}
                className="bg-white rounded-2xl border border-[#EEDCC9] p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#F3E5D5]">
                    <ProductArtwork
                      categorySlug={cat.slug}
                      variant={variants[idx % variants.length]}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-extrabold text-sm text-[#1F1D1B]">{cat.name}</h2>
                    <span className="rounded-full bg-[#FEF3C7] text-[#92400E] px-2.5 py-0.5 text-[11px] font-bold">
                      {liveProducts.length} SKUs
                    </span>
                  </div>
                  <p className="text-xs text-[#5C554E]">{cat.description}</p>
                </div>

                <div className="pt-2 border-t border-[#F3E5D5] flex items-center justify-between">
                  <span className="text-xs font-bold text-[#C8430A]">
                    From {formatINR(minPrice)}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleEditSelect(cat)}
                      className="text-xs font-bold text-[#C8430A] hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${cat.name}`}
                      onClick={() => void deleteCategory(cat.slug)}
                      className="text-[#8C8278] hover:text-[#991B1B] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-[#EEDCC9] p-6 max-w-2xl space-y-4"
        >
          <h2 className="font-extrabold text-base text-[#1F1D1B]">Add / Edit Category</h2>
          {errorMsg && (
            <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3 py-2 text-xs font-bold">
              {errorMsg}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="cat-name" className="block text-xs font-bold mb-1">
                Category Name
              </label>
              <input
                id="cat-name"
                required
                value={name}
                onChange={(e) => {
                  const val = e.target.value;
                  setName(val);
                  if (!slugTouched) {
                    setSlug(
                      val
                        .toLowerCase()
                        .replace(/[^a-z0-9]+/g, "-")
                        .replace(/^-|-$/g, "")
                    );
                  }
                }}
                placeholder="e.g., Sky Shots"
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="cat-slug" className="block text-xs font-bold mb-1">
                URL Slug
              </label>
              <input
                id="cat-slug"
                required
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="sky-shots"
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="cat-price" className="block text-xs font-bold mb-1">
                Starting Price (₹)
              </label>
              <input
                id="cat-price"
                type="number"
                min={1}
                value={startingPrice}
                onChange={(e) => setStartingPrice(Number(e.target.value))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div>
            <label htmlFor="cat-desc" className="block text-xs font-bold mb-1">
              Description
            </label>
            <input
              id="cat-desc"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Multi-shot aerial comets and festive sky displays."
              className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> {saving ? "Saving..." : "Save Category"}
          </button>
        </form>
      </div>
    </AdminShell>
  );
}
