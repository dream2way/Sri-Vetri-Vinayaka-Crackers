"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ImagePlus, Plus, Star, Trash2, Upload, Video, X } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import type { CategorySlug, Product } from "@/data/store";
import { discountPercent, extractYouTubeVideoId, slugify } from "@/lib/utils";

const HIGHLIGHT_OPTIONS = [
  "",
  "Best Seller",
  "Hot Deal",
  "New Arrival",
  "Kids Special",
  "Festival Special",
  "Green Choice",
];

export function createBlankProduct(categories: { slug: string; name: string }[]): Product {
  const suffix = Math.floor(100 + Math.random() * 899);
  const defaultCat = categories[0];
  return {
    id: `prod-${Date.now()}`,
    slug: `new-firework-${suffix}`,
    sku: `SVV-NEW-${suffix}`,
    name: "",
    shortDesc: "",
    categorySlug: (defaultCat?.slug ?? "sparklers") as CategorySlug,
    categoryName: defaultCat?.name ?? "Sparklers",
    subCategory: "",
    manufacturer: "Sri Kaliswari Fireworks, Sivakasi",
    mrp: 300,
    price: 199,
    stock: 50,
    packContents: "10 Pieces / Box",
    burnDuration: "~30 Seconds",
    soundProfile: "Silent Visual",
    recommendedAge: "12+ (Adult Supervision)",
    pesoCompliant: true,
    greenCracker: true,
    pesoBatchRef: `PESO-TN-SVK-2026-${suffix}`,
    safetyInstruction: "Outdoor use only. Keep a bucket of water nearby.",
    overviewTitle: "Festive Sivakasi Selection",
    overviewBody: "",
    featured: false,
    highlightBadge: "",
    status: "Published",
    rating: 4.9,
    reviewCount: 0,
    artVariant: "gold",
    imageUrl: "",
    galleryImages: [],
    videoUrl: "",
    bulkTiers: [
      { minQty: 1, label: "1–9 Boxes", unitPrice: 199 },
      { minQty: 10, label: "10+ Boxes", unitPrice: 179 },
    ],
    specs: [{ label: "Origin", value: "Sivakasi, Tamil Nadu" }],
    reviews: [],
  };
}

export function AdminProductForm({
  editing,
  setEditing,
  isNewMode,
  onCancelNew,
  onSaved,
  onOpenQuickCat,
  formRef,
}: {
  editing: Product;
  setEditing: React.Dispatch<React.SetStateAction<Product>>;
  isNewMode: boolean;
  onCancelNew?: () => void;
  onSaved?: (saved: Product) => void;
  onOpenQuickCat?: () => void;
  formRef?: React.RefObject<HTMLFormElement | null>;
}) {
  const { categories, saveProduct, deleteProductReview, showToast } = useStore();
  const [prodSlugTouched, setProdSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const currentDiscountPct = discountPercent(editing.mrp, editing.price);
  const ytPreviewId = extractYouTubeVideoId(editing.videoUrl);

  const uploadImageFile = async (file: File): Promise<string | null> => {
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setFormError(data.error || "Image upload failed");
        return null;
      }
      return String(data.url);
    } catch {
      setFormError("Network error while uploading image");
      return null;
    }
  };

  const handlePrimaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setUploading(true);
    try {
      const url = await uploadImageFile(file);
      if (url) {
        setEditing((prev) => ({ ...prev, imageUrl: url }));
        showToast("Primary product image uploaded");
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    const remainingSlots = Math.max(0, 4 - (editing.galleryImages?.length ?? 0));
    if (remainingSlots === 0) {
      showToast("Maximum 4 gallery images allowed");
      e.target.value = "";
      return;
    }
    setFormError(null);
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of files.slice(0, remainingSlots)) {
        const url = await uploadImageFile(file);
        if (url) uploaded.push(url);
      }
      if (uploaded.length > 0) {
        setEditing((prev) => ({
          ...prev,
          galleryImages: [...(prev.galleryImages ?? []), ...uploaded].slice(0, 4),
        }));
        showToast(`Uploaded ${uploaded.length} gallery image(s)`);
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (editing.price <= 0 || editing.mrp <= 0 || editing.price > editing.mrp) {
      setFormError("MRP and Selling Price must be > 0, and Selling Price cannot exceed MRP.");
      return;
    }
    if (editing.videoUrl?.trim() && !extractYouTubeVideoId(editing.videoUrl)) {
      setFormError("Please enter a valid YouTube URL (e.g., https://youtube.com/watch?v=...) or leave it blank.");
      return;
    }
    setSaving(true);
    const cat = categories.find((c) => c.slug === editing.categorySlug);
    const clampedTiers = (editing.bulkTiers ?? []).map((tier) => ({
      ...tier,
      unitPrice: Math.min(editing.price, Math.max(1, tier.unitPrice || editing.price)),
    }));
    const payload: Product = {
      ...editing,
      bulkTiers: clampedTiers,
      categoryName: cat?.name ?? editing.categoryName,
      shortDesc: editing.shortDesc || editing.overviewBody.slice(0, 120),
    };
    const res = await saveProduct(payload);
    setSaving(false);
    if (!res.ok) {
      setFormError(res.error || "Could not save product.");
      return;
    }
    setProdSlugTouched(false);
    onSaved?.(payload);
  };

  return (
    <div className="space-y-6">
      <form
        ref={formRef}
        id="product-editor-form"
        onSubmit={handleSave}
        className="bg-white rounded-3xl border border-[#EEDCC9] p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-extrabold text-[#1F1D1B]">
            {isNewMode
              ? "Add New Product Listing"
              : `Edit Product: ${editing.name || editing.sku}`}
          </h2>
          <div className="flex items-center gap-3">
            {isNewMode && onCancelNew && (
              <button
                type="button"
                onClick={onCancelNew}
                className="text-xs font-bold text-[#5C554E] hover:underline cursor-pointer"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 cursor-pointer"
            >
              {saving ? "SAVING..." : isNewMode ? "PUBLISH PRODUCT" : "SAVE CHANGES"}
            </button>
          </div>
        </div>

        {formError && (
          <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-4 py-2.5 text-xs font-bold">
            {formError}
          </div>
        )}

        {/* 1. Basic Information */}
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold text-[#1F1D1B]">1. Basic Information</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="sm:col-span-2 lg:col-span-2">
              <label htmlFor="prod-name" className="block text-xs font-bold mb-1">
                Product Name
              </label>
              <input
                id="prod-name"
                required
                value={editing.name}
                onChange={(e) => {
                  const nextName = e.target.value;
                  setEditing((prev) => ({
                    ...prev,
                    name: nextName,
                    slug:
                      isNewMode && !prodSlugTouched
                        ? slugify(nextName) || prev.slug
                        : prev.slug,
                  }));
                }}
                placeholder="e.g., 5000 Wala Mega Garland"
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-sku" className="block text-xs font-bold mb-1">
                SKU Code
              </label>
              <input
                id="prod-sku"
                required
                value={editing.sku}
                onChange={(e) => setEditing((prev) => ({ ...prev, sku: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="prod-cat" className="block text-xs font-bold">
                  Category
                </label>
                {onOpenQuickCat && (
                  <button
                    type="button"
                    onClick={onOpenQuickCat}
                    className="text-[11px] font-bold text-[#C8430A] hover:underline cursor-pointer"
                  >
                    + Add Category
                  </button>
                )}
              </div>
              <select
                id="prod-cat"
                value={editing.categorySlug}
                onChange={(e) => {
                  const nextSlug = e.target.value as CategorySlug;
                  const found = categories.find((c) => c.slug === nextSlug);
                  setEditing((prev) => ({
                    ...prev,
                    categorySlug: nextSlug,
                    categoryName: found?.name ?? prev.categoryName,
                  }));
                }}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prod-subcat" className="block text-xs font-bold mb-1">
                Sub Category
              </label>
              <input
                id="prod-subcat"
                value={editing.subCategory ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, subCategory: e.target.value }))}
                placeholder="e.g., Atom Bomb, Kids Fancy"
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-mfg" className="block text-xs font-bold mb-1">
                Manufacturer (Sivakasi)
              </label>
              <input
                id="prod-mfg"
                value={editing.manufacturer}
                onChange={(e) => setEditing((prev) => ({ ...prev, manufacturer: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        {/* 2. Product Media */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#1F1D1B]">2. Product Media</h3>
            {uploading && (
              <span className="text-xs font-bold text-[#C8430A]">Uploading image...</span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {editing.imageUrl ? (
              <div className="aspect-square rounded-2xl border-2 border-[#C8430A] overflow-hidden relative bg-[#FFF7EE]">
                <img
                  src={editing.imageUrl}
                  alt={editing.name || "Primary product"}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  aria-label="Remove primary image"
                  onClick={() => setEditing((prev) => ({ ...prev, imageUrl: "" }))}
                  className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full bg-white/95 border border-[#EEDCC9] flex items-center justify-center text-[#991B1B] shadow-xs cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <span className="absolute bottom-1.5 left-1.5 bg-white/95 px-2 py-0.5 rounded text-[10px] font-bold text-[#C8430A]">
                  Primary Photo
                </span>
              </div>
            ) : (
              <label
                htmlFor="prod-primary-upload"
                className="aspect-square rounded-2xl border-2 border-dashed border-[#C8430A]/50 bg-[#FFF7EE] hover:bg-[#FEECE2]/50 flex flex-col items-center justify-center gap-1.5 p-3 text-center cursor-pointer transition-colors"
              >
                <Upload className="w-5 h-5 text-[#C8430A]" />
                <span className="text-[11px] font-bold text-[#1F1D1B]">Upload Primary Image</span>
                <span className="text-[10px] text-[#5C554E]">PNG, JPG, WebP</span>
                <input
                  id="prod-primary-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handlePrimaryUpload}
                  className="sr-only"
                />
              </label>
            )}

            {(editing.galleryImages ?? []).map((imgUrl, idx) => (
              <div
                key={`${imgUrl}-${idx}`}
                className="aspect-square rounded-2xl border border-[#EEDCC9] overflow-hidden relative bg-[#FFF7EE]"
              >
                <img
                  src={imgUrl}
                  alt={`Gallery ${idx + 2}`}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  aria-label={`Remove gallery image ${idx + 2}`}
                  onClick={() =>
                    setEditing((prev) => ({
                      ...prev,
                      galleryImages: (prev.galleryImages ?? []).filter((_, i) => i !== idx),
                    }))
                  }
                  className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full bg-white/95 border border-[#EEDCC9] flex items-center justify-center text-[#991B1B] shadow-xs cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}

            {(editing.galleryImages ?? []).length < 4 && (
              <label
                htmlFor="prod-gallery-upload"
                className="aspect-square rounded-2xl border-2 border-dashed border-[#EEDCC9] bg-[#FFF7EE] hover:border-[#C8430A] flex flex-col items-center justify-center gap-1.5 p-3 text-center cursor-pointer transition-colors"
              >
                <ImagePlus className="w-5 h-5 text-[#5C554E]" />
                <span className="text-[11px] font-semibold text-[#5C554E]">Add Gallery Photos</span>
                <input
                  id="prod-gallery-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  multiple
                  onChange={handleGalleryUpload}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-image-url" className="block text-xs font-bold mb-1">
                Primary Image URL (auto-filled on upload, or paste URL)
              </label>
              <input
                id="prod-image-url"
                value={editing.imageUrl ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, imageUrl: e.target.value }))}
                placeholder="/api/uploads/... or https://..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="prod-video-url" className="block text-xs font-bold mb-1 flex items-center gap-1.5">
                <Video className="w-3.5 h-3.5 text-[#C8430A]" /> YouTube Video URL (Firing Demo)
              </label>
              <input
                id="prod-video-url"
                value={editing.videoUrl ?? ""}
                onChange={(e) => setEditing((prev) => ({ ...prev, videoUrl: e.target.value }))}
                placeholder="https://youtube.com/watch?v=... or https://youtu.be/..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
              />
              {editing.videoUrl?.trim() && (
                <p
                  className={`text-[10px] font-bold mt-1 ${
                    ytPreviewId ? "text-[#15803D]" : "text-[#B91C1C]"
                  }`}
                >
                  {ytPreviewId
                    ? `Valid YouTube Video (${ytPreviewId}) — embedded player active on product page`
                    : "Enter a valid youtube.com/watch?v=..., youtu.be/..., or /shorts/... link"}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* 3. Stock & Pricing */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-extrabold text-[#1F1D1B]">
              3. Pricing, Discounts &amp; Inventory
            </h3>
            {currentDiscountPct > 0 && (
              <span className="rounded-full bg-[#DCFCE7] text-[#15803D] px-2.5 py-0.5 text-[11px] font-bold">
                {currentDiscountPct}% Product Discount Applied
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label htmlFor="prod-mrp" className="block text-xs font-bold mb-1">
                MRP Price (₹)
              </label>
              <input
                id="prod-mrp"
                type="number"
                min={1}
                value={editing.mrp}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, mrp: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-discount-pct" className="block text-xs font-bold mb-1">
                Product Discount (%)
              </label>
              <input
                id="prod-discount-pct"
                type="number"
                min={0}
                max={95}
                value={currentDiscountPct}
                onChange={(e) => {
                  const pct = Math.min(95, Math.max(0, Number(e.target.value) || 0));
                  setEditing((prev) => {
                    const nextPrice = Math.max(1, Math.round(prev.mrp * (1 - pct / 100)));
                    return {
                      ...prev,
                      price: nextPrice,
                      bulkTiers: (prev.bulkTiers ?? []).map((tier) =>
                        tier.minQty === 1 || tier.unitPrice > nextPrice
                          ? { ...tier, unitPrice: nextPrice }
                          : tier
                      ),
                    };
                  });
                }}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-price" className="block text-xs font-bold mb-1">
                Our Price (₹)
              </label>
              <input
                id="prod-price"
                type="number"
                min={1}
                value={editing.price}
                onChange={(e) => {
                  const nextPrice = Number(e.target.value);
                  setEditing((prev) => ({
                    ...prev,
                    price: nextPrice,
                    bulkTiers:
                      nextPrice > 0
                        ? (prev.bulkTiers ?? []).map((tier) =>
                            tier.minQty === 1 || tier.unitPrice > nextPrice
                              ? { ...tier, unitPrice: nextPrice }
                              : tier
                          )
                        : prev.bulkTiers,
                  }));
                }}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-stock" className="block text-xs font-bold mb-1">
                Available Stock (Boxes)
              </label>
              <input
                id="prod-stock"
                type="number"
                min={0}
                value={editing.stock}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, stock: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFF7EE] border border-[#EEDCC9] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-[#1F1D1B]">Bulk Quantity Tier Discounts</p>
                <p className="text-[11px] text-[#5C554E]">
                  Automatic unit price discounts when customers buy multiple boxes.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditing((prev) => {
                    const existingTiers = prev.bulkTiers ?? [];
                    const maxQty = existingTiers.reduce((m, t) => Math.max(m, t.minQty), 0);
                    const nextMinQty = maxQty < 10 ? 10 : maxQty + 10;
                    return {
                      ...prev,
                      bulkTiers: [
                        ...existingTiers,
                        {
                          minQty: nextMinQty,
                          label: `${nextMinQty}+ Boxes`,
                          unitPrice: Math.max(1, Math.round(prev.price * 0.9)),
                        },
                      ],
                    };
                  });
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#EEDCC9] px-2.5 py-1.5 text-[11px] font-bold text-[#C8430A] hover:border-[#C8430A] cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Discount Tier
              </button>
            </div>

            {(editing.bulkTiers ?? []).length > 0 && (
              <div className="space-y-2">
                {(editing.bulkTiers ?? []).map((tier, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="number"
                      min={1}
                      aria-label={`Tier ${idx + 1} minimum quantity`}
                      value={tier.minQty || ""}
                      onChange={(e) => {
                        const val =
                          e.target.value === "" ? 0 : Math.max(0, Number(e.target.value) || 0);
                        setEditing((prev) => {
                          const next = [...(prev.bulkTiers ?? [])];
                          next[idx] = { ...tier, minQty: val };
                          return { ...prev, bulkTiers: next };
                        });
                      }}
                      placeholder="Min Qty"
                      className="col-span-3 rounded-lg border border-[#EEDCC9] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      aria-label={`Tier ${idx + 1} label`}
                      value={tier.label}
                      onChange={(e) =>
                        setEditing((prev) => {
                          const next = [...(prev.bulkTiers ?? [])];
                          next[idx] = { ...tier, label: e.target.value };
                          return { ...prev, bulkTiers: next };
                        })
                      }
                      placeholder="e.g., 10+ Boxes"
                      className="col-span-5 rounded-lg border border-[#EEDCC9] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      aria-label={`Tier ${idx + 1} unit price`}
                      value={tier.unitPrice || ""}
                      onChange={(e) => {
                        const val =
                          e.target.value === "" ? 0 : Math.max(0, Number(e.target.value) || 0);
                        setEditing((prev) => {
                          const next = [...(prev.bulkTiers ?? [])];
                          next[idx] = { ...tier, unitPrice: val };
                          return { ...prev, bulkTiers: next };
                        });
                      }}
                      placeholder="Unit ₹"
                      className="col-span-3 rounded-lg border border-[#EEDCC9] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      aria-label={`Remove tier ${idx + 1}`}
                      onClick={() =>
                        setEditing((prev) => ({
                          ...prev,
                          bulkTiers: (prev.bulkTiers ?? []).filter((_, i) => i !== idx),
                        }))
                      }
                      className="col-span-1 text-[#8C8278] hover:text-[#991B1B] flex justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 4. Specifications, Marketing Badges & Visibility */}
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold text-[#1F1D1B]">
            4. Specifications, Badges &amp; Visibility
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="prod-pack" className="block text-xs font-bold mb-1">
                Pieces / Packet
              </label>
              <input
                id="prod-pack"
                value={editing.packContents}
                onChange={(e) => setEditing((prev) => ({ ...prev, packContents: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-burn" className="block text-xs font-bold mb-1">
                Burn Duration
              </label>
              <input
                id="prod-burn"
                value={editing.burnDuration}
                onChange={(e) => setEditing((prev) => ({ ...prev, burnDuration: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-age" className="block text-xs font-bold mb-1">
                Age Recommendation
              </label>
              <input
                id="prod-age"
                value={editing.recommendedAge}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, recommendedAge: e.target.value }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label htmlFor="prod-highlight" className="block text-xs font-bold mb-1">
                Display Highlight Badge
              </label>
              <select
                id="prod-highlight"
                value={editing.highlightBadge ?? ""}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, highlightBadge: e.target.value }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              >
                {HIGHLIGHT_OPTIONS.map((opt) => (
                  <option key={opt || "none"} value={opt}>
                    {opt || "None (Standard)"}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="prod-visibility" className="block text-xs font-bold mb-1">
                Store Visibility
              </label>
              <select
                id="prod-visibility"
                value={editing.status}
                onChange={(e) =>
                  setEditing((prev) => ({
                    ...prev,
                    status: e.target.value as Product["status"],
                  }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              >
                <option value="Published">Active (Public Store)</option>
                <option value="Internal">Internal Stock (Warehouse Only)</option>
                <option value="Draft">Disabled (Hidden)</option>
              </select>
            </div>
            <div>
              <label htmlFor="prod-sound" className="block text-xs font-bold mb-1">
                Sound Profile
              </label>
              <input
                id="prod-sound"
                value={editing.soundProfile}
                onChange={(e) => setEditing((prev) => ({ ...prev, soundProfile: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-art" className="block text-xs font-bold mb-1">
                Fallback Artwork Theme
              </label>
              <select
                id="prod-art"
                value={editing.artVariant}
                onChange={(e) =>
                  setEditing((prev) => ({
                    ...prev,
                    artVariant: e.target.value as Product["artVariant"],
                  }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              >
                <option value="gold">Gold</option>
                <option value="crimson">Crimson</option>
                <option value="terracotta">Terracotta</option>
                <option value="amber">Amber</option>
                <option value="emerald">Emerald</option>
                <option value="indigo">Indigo</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-short" className="block text-xs font-bold mb-1">
                Short Card Tagline
              </label>
              <input
                id="prod-short"
                value={editing.shortDesc}
                onChange={(e) => setEditing((prev) => ({ ...prev, shortDesc: e.target.value }))}
                placeholder="Shown on product grid cards..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-overview-title" className="block text-xs font-bold mb-1">
                Overview Headline
              </label>
              <input
                id="prod-overview-title"
                value={editing.overviewTitle}
                onChange={(e) => setEditing((prev) => ({ ...prev, overviewTitle: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prod-desc" className="block text-xs font-bold mb-1">
              Product Description
            </label>
            <textarea
              id="prod-desc"
              rows={2}
              value={editing.overviewBody}
              onChange={(e) => setEditing((prev) => ({ ...prev, overviewBody: e.target.value }))}
              className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-2xl bg-[#FFF7EE] border border-[#EEDCC9] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-[#1F1D1B]">Specification Table Rows</p>
              <button
                type="button"
                onClick={() =>
                  setEditing((prev) => ({
                    ...prev,
                    specs: [...(prev.specs ?? []), { label: "", value: "" }],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#EEDCC9] px-2.5 py-1.5 text-[11px] font-bold text-[#C8430A] hover:border-[#C8430A] cursor-pointer"
              >
                <Plus className="w-3 h-3" /> Add Spec
              </button>
            </div>
            {(editing.specs ?? []).length > 0 && (
              <div className="space-y-2">
                {(editing.specs ?? []).map((sp, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      aria-label={`Spec ${idx + 1} label`}
                      value={sp.label}
                      onChange={(e) =>
                        setEditing((prev) => {
                          const next = [...(prev.specs ?? [])];
                          next[idx] = { ...sp, label: e.target.value };
                          return { ...prev, specs: next };
                        })
                      }
                      placeholder="Label"
                      className="col-span-5 rounded-lg border border-[#EEDCC9] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      aria-label={`Spec ${idx + 1} value`}
                      value={sp.value}
                      onChange={(e) =>
                        setEditing((prev) => {
                          const next = [...(prev.specs ?? [])];
                          next[idx] = { ...sp, value: e.target.value };
                          return { ...prev, specs: next };
                        })
                      }
                      placeholder="Value"
                      className="col-span-6 rounded-lg border border-[#EEDCC9] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      aria-label={`Remove spec ${idx + 1}`}
                      onClick={() =>
                        setEditing((prev) => ({
                          ...prev,
                          specs: (prev.specs ?? []).filter((_, i) => i !== idx),
                        }))
                      }
                      className="col-span-1 text-[#8C8278] hover:text-[#991B1B] flex justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 5. Safety & PESO Compliance */}
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold text-[#1F1D1B]">5. Details &amp; Safety</h3>
          <div className="flex flex-wrap gap-5 text-xs font-semibold">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.pesoCompliant}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, pesoCompliant: e.target.checked }))
                }
                className="accent-[#15803D]"
              />
              <span>PESO Approved / Compliant</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.greenCracker}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, greenCracker: e.target.checked }))
                }
                className="accent-[#15803D]"
              />
              <span>CSIR-NEERI Green Cracker</span>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-peso" className="block text-xs font-bold mb-1">
                PESO Approval / Batch Ref
              </label>
              <input
                id="prod-peso"
                value={editing.pesoBatchRef}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, pesoBatchRef: e.target.value }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-safety" className="block text-xs font-bold mb-1">
                Primary Safety Instruction
              </label>
              <input
                id="prod-safety"
                value={editing.safetyInstruction}
                onChange={(e) =>
                  setEditing((prev) => ({ ...prev, safetyInstruction: e.target.value }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
          </div>
        </div>

        {/* 6. Search & SEO Metadata */}
        <div className="space-y-3">
          <h3 className="text-sm font-extrabold text-[#1F1D1B]">6. Search &amp; SEO Metadata</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="prod-slug" className="block text-xs font-bold mb-1">
                Product Slug
              </label>
              <input
                id="prod-slug"
                required
                value={editing.slug}
                onChange={(e) => {
                  setProdSlugTouched(true);
                  setEditing((prev) => ({ ...prev, slug: e.target.value }));
                }}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-sort-order" className="block text-xs font-bold mb-1">
                Custom Sort Order
              </label>
              <input
                id="prod-sort-order"
                type="number"
                value={editing.sortOrder ?? ""}
                onChange={(e) =>
                  setEditing((prev) => ({
                    ...prev,
                    sortOrder:
                      e.target.value === "" ? undefined : Number(e.target.value),
                  }))
                }
                placeholder="Auto"
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-meta" className="block text-xs font-bold mb-1">
                Meta Title
              </label>
              <input
                id="prod-meta"
                readOnly
                value={`${editing.name || "Product"} | SRIVETRIVINAYAKA CRACKERS`}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm text-[#5C554E]"
              />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-[#F3E5D5] flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={editing.featured}
              onChange={(e) => setEditing((prev) => ({ ...prev, featured: e.target.checked }))}
              className="accent-[#C8430A]"
            />
            <span>Feature on Homepage Collection</span>
          </label>

          <button
            type="submit"
            disabled={saving || uploading}
            className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-6 py-3 cursor-pointer"
          >
            {saving ? "SAVING..." : uploading ? "UPLOADING IMAGE..." : "SAVE PRODUCT LISTING"}
          </button>
        </div>
      </form>

      {!isNewMode && (
        <div className="bg-white rounded-3xl border border-[#EEDCC9] p-6 sm:p-8 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-[#1F1D1B]">
                Customer Reviews ({editing.reviews.length})
              </h2>
              <p className="text-xs text-[#5C554E]">
                Moderate reviews for &ldquo;{editing.name}&rdquo; (Rating: {editing.rating} ★)
              </p>
            </div>
            <Link href="/admin/coupons" className="text-xs font-bold text-[#C8430A] hover:underline">
              Manage Coupons
            </Link>
          </div>
          {editing.reviews.length === 0 ? (
            <p className="text-xs text-[#5C554E]">No customer reviews for this product yet.</p>
          ) : (
            <div className="space-y-3">
              {editing.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-2xl border border-[#F3E5D5] bg-[#FFF7EE]/60 p-4 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#1F1D1B]">{rev.author}</span>
                      <span className="text-[#5C554E]">• {rev.city}</span>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FEF3C7] text-[#92400E] px-2 py-0.5 text-[10px] font-bold">
                        <Star className="w-3 h-3 fill-current" /> {rev.rating}
                      </span>
                      <span className="text-[#8C8278]">{rev.date}</span>
                    </div>
                    <p className="text-[#1F1D1B]">{rev.comment}</p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Delete review by ${rev.author}`}
                    onClick={async () => {
                      if (!window.confirm(`Remove review by ${rev.author}?`)) return;
                      await deleteProductReview(editing.id, rev.id);
                    }}
                    className="text-[#8C8278] hover:text-[#991B1B] cursor-pointer shrink-0 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
