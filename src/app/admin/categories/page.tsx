"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Copy, ImagePlus, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import { ProductArtwork } from "@/components/FestiveArtwork";
import { formatINR, slugify } from "@/lib/utils";
import type { Category, CategorySlug } from "@/data/store";

interface MediaAsset {
  filename: string;
  url: string;
  size: number;
  updatedAt: string;
  source: "storage" | "local";
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const ACCENT_PRESETS = [
  { id: "amber", label: "Warm Amber", bg: "bg-[#FEF3C7]", badge: "bg-[#FEF3C7] text-[#92400E]" },
  { id: "crimson", label: "Festive Crimson", bg: "bg-[#FEE2E2]", badge: "bg-[#FEE2E2] text-[#991B1B]" },
  { id: "terracotta", label: "Saffron Terracotta", bg: "bg-[#FEECE2]", badge: "bg-[#FEECE2] text-[#C8430A]" },
  { id: "emerald", label: "Green Cracker", bg: "bg-[#DCFCE7]", badge: "bg-[#DCFCE7] text-[#15803D]" },
  { id: "indigo", label: "Night Sky Indigo", bg: "bg-[#E0E7FF]", badge: "bg-[#E0E7FF] text-[#3730A3]" },
] as const;

export default function AdminCategoriesPage() {
  const {
    categories,
    products,
    showroom,
    saveCategory,
    deleteCategory,
    refreshBootstrap,
    showToast,
  } = useStore();
  const variants = ["gold", "crimson", "terracotta", "emerald", "indigo", "amber"] as const;

  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [startingPrice, setStartingPrice] = useState(199);
  const [accentPresetId, setAccentPresetId] = useState<string>("amber");
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Media Library state
  const [mediaFiles, setMediaFiles] = useState<MediaAsset[]>([]);
  const [mediaLoading, setMediaLoading] = useState(true);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const loadMedia = useCallback(async () => {
    setMediaLoading(true);
    setMediaError(null);
    try {
      const res = await fetch("/api/upload", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.files)) {
        setMediaFiles(data.files);
      } else {
        setMediaError(data.error || "Could not load media library.");
      }
    } catch {
      setMediaError("Network error while loading media library.");
    } finally {
      setMediaLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/upload", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!active) return;
        if (res.ok && Array.isArray(data.files)) {
          setMediaFiles(data.files);
        } else {
          setMediaError(data.error || "Could not load media library.");
        }
      })
      .catch(() => {
        if (active) setMediaError("Network error while loading media library.");
      })
      .finally(() => {
        if (active) setMediaLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleEditSelect = (cat: Category) => {
    setErrorMsg(null);
    setEditingCat(cat);
    setName(cat.name);
    setShortName(cat.shortName || cat.name);
    setCtaLabel(cat.ctaLabel || `Explore ${cat.name}`);
    setSlug(cat.slug);
    setSlugTouched(true);
    setDescription(cat.description);
    setStartingPrice(cat.startingPrice);
    const foundPreset = ACCENT_PRESETS.find((p) => p.bg === cat.accentBg);
    setAccentPresetId(foundPreset?.id ?? "amber");
  };

  const resetCategoryForm = () => {
    setEditingCat(null);
    setName("");
    setShortName("");
    setCtaLabel("");
    setSlug("");
    setSlugTouched(false);
    setDescription("");
    setStartingPrice(199);
    setAccentPresetId("amber");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    const resolvedSlug = (editingCat?.slug || slugify(slug || name)) as CategorySlug;
    const preset = ACCENT_PRESETS.find((p) => p.id === accentPresetId) ?? ACCENT_PRESETS[0];
    const res = await saveCategory({
      name: name.trim(),
      slug: resolvedSlug,
      isNew: !editingCat,
      shortName: shortName.trim() || name.trim(),
      ctaLabel: ctaLabel.trim() || `Explore ${name.trim()}`,
      accentBg: preset.bg,
      accentBadge: preset.badge,
      description: description.trim() || `${name.trim()} fireworks collection.`,
      startingPrice,
    });
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Failed to save category");
      return;
    }
    resetCategoryForm();
  };

  const handleDeleteCategory = async (cat: Category) => {
    if (!window.confirm(`Delete category "${cat.name}"? This cannot be undone.`)) {
      return;
    }
    setErrorMsg(null);
    const res = await deleteCategory(cat.slug);
    if (!res.ok) {
      setErrorMsg(res.error || "Failed to delete category");
    } else if (editingCat?.slug === cat.slug) {
      resetCategoryForm();
    }
  };

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setMediaError(null);
    setMediaUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setMediaError(data.error || "Image upload failed.");
      } else {
        showToast("Uploaded image to Media Library");
        await loadMedia();
      }
    } catch {
      setMediaError("Network error while uploading image.");
    } finally {
      setMediaUploading(false);
      e.target.value = "";
    }
  };

  const isAssetInUse = (url: string): string | null => {
    if (showroom.specialOfferImageUrl === url) return "Homepage Special Offer";
    const prod = products.find(
      (p) => p.imageUrl === url || (p.galleryImages ?? []).includes(url)
    );
    return prod ? prod.name : null;
  };

  const handleDeleteMedia = async (asset: MediaAsset) => {
    const usedBy = isAssetInUse(asset.url);
    const confirmMsg = usedBy
      ? `"${asset.filename}" is currently used by "${usedBy}". Delete anyway?`
      : `Delete "${asset.filename}" permanently?`;
    if (!window.confirm(confirmMsg)) return;

    setMediaError(null);
    try {
      const res = await fetch(
        `/api/upload?filename=${encodeURIComponent(asset.filename)}`,
        { method: "DELETE" }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMediaError(data.error || "Failed to delete media asset.");
        return;
      }
      setMediaFiles((prev) => prev.filter((m) => m.filename !== asset.filename));
      await refreshBootstrap();
      showToast("Media asset deleted");
    } catch {
      setMediaError("Network error while deleting media asset.");
    }
  };

  return (
    <AdminShell>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
            Categories &amp; Media Library ({categories.length})
          </h1>
          <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
            Add or update storefront categories, inspect live SKU counts, and manage uploaded product &amp; banner images.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat, idx) => {
            const allInCat = products.filter((p) => p.categorySlug === cat.slug);
            const liveProducts = allInCat.filter((p) => p.status === "Published");
            const draftCount = allInCat.length - liveProducts.length;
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
                      {liveProducts.length} Live
                      {draftCount > 0 ? ` (${draftCount} Hidden)` : ""}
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
                      onClick={() => void handleDeleteCategory(cat)}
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
          className="bg-white rounded-2xl border border-[#EEDCC9] p-6 max-w-3xl space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-extrabold text-base text-[#1F1D1B]">
              {editingCat ? `Edit Category: ${editingCat.name}` : "Add New Category"}
            </h2>
            {editingCat && (
              <button
                type="button"
                onClick={resetCategoryForm}
                className="text-xs font-bold text-[#5C554E] hover:underline cursor-pointer"
              >
                New Category
              </button>
            )}
          </div>
          {errorMsg && (
            <div role="alert" className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3 py-2 text-xs font-bold">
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
                    setSlug(slugify(val));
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
                readOnly={Boolean(editingCat)}
                aria-readonly={Boolean(editingCat)}
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value);
                }}
                placeholder="sky-shots"
                className={`w-full rounded-xl border border-[#EEDCC9] px-3 py-2 text-xs ${
                  editingCat ? "bg-[#FFF7EE]/60 text-[#5C554E] cursor-not-allowed" : "bg-[#FFF7EE]"
                }`}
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="cat-short-name" className="block text-xs font-bold mb-1">
                Short Label
              </label>
              <input
                id="cat-short-name"
                value={shortName}
                onChange={(e) => setShortName(e.target.value)}
                placeholder="e.g., Sky Shots"
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="cat-cta-label" className="block text-xs font-bold mb-1">
                Button Text (CTA)
              </label>
              <input
                id="cat-cta-label"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Explore Sky Shots"
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label htmlFor="cat-accent" className="block text-xs font-bold mb-1">
                Theme Accent Color
              </label>
              <select
                id="cat-accent"
                value={accentPresetId}
                onChange={(e) => setAccentPresetId(e.target.value)}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs font-semibold"
              >
                {ACCENT_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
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

        {/* Media Library Section */}
        <section className="bg-white rounded-3xl border border-[#EEDCC9] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-extrabold text-lg text-[#1F1D1B] flex items-center gap-2">
                <ImagePlus className="w-5 h-5 text-[#C8430A]" />
                Uploaded Media Library ({mediaFiles.length})
              </h2>
              <p className="text-xs text-[#5C554E] mt-0.5">
                Browse uploaded product and banner images, copy asset URLs, or remove unused files.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadMedia()}
                disabled={mediaLoading}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-white hover:border-[#C8430A] px-3 py-2 text-xs font-bold text-[#1F1D1B] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${mediaLoading ? "animate-spin" : ""}`} /> Refresh
              </button>
              <label
                htmlFor="media-lib-upload"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white px-4 py-2 text-xs font-bold cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {mediaUploading ? "Uploading..." : "Upload Image"}
                <input
                  id="media-lib-upload"
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  disabled={mediaUploading}
                  onChange={handleMediaUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          {mediaError && (
            <div role="alert" className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2 text-xs font-bold">
              {mediaError}
            </div>
          )}

          {mediaLoading ? (
            <p className="text-xs text-[#5C554E] py-4">Loading media assets...</p>
          ) : mediaFiles.length === 0 ? (
            <div className="rounded-2xl bg-[#FFF7EE] border border-[#F3E5D5] p-6 text-center text-xs text-[#5C554E]">
              No uploaded images found yet. Upload an image above or from the Product Editor.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {mediaFiles.map((asset) => {
                const usedBy = isAssetInUse(asset.url);
                return (
                  <div
                    key={asset.filename}
                    className="rounded-2xl border border-[#EEDCC9] bg-[#FFF7EE]/60 overflow-hidden flex flex-col justify-between"
                  >
                    <div className="aspect-square bg-white overflow-hidden">
                      <img
                        src={asset.url}
                        alt={asset.filename}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-2.5 space-y-1.5 text-[11px]">
                      <p className="font-bold text-[#1F1D1B] truncate" title={asset.filename}>
                        {asset.filename}
                      </p>
                      <p className="text-[#5C554E] truncate">
                        {formatBytes(asset.size)}
                        {usedBy ? ` • ${usedBy}` : " • Unused"}
                      </p>
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof navigator !== "undefined" && navigator.clipboard) {
                              void navigator.clipboard.writeText(asset.url);
                              showToast("Copied image URL");
                            }
                          }}
                          className="inline-flex items-center gap-1 font-bold text-[#C8430A] hover:underline cursor-pointer"
                        >
                          <Copy className="w-3 h-3" /> Copy URL
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${asset.filename}`}
                          onClick={() => void handleDeleteMedia(asset)}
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
          )}
        </section>
      </div>
    </AdminShell>
  );
}
