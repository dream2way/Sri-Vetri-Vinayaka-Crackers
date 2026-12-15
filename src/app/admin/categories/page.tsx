"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Edit3,
  ImagePlus,
  LayoutGrid,
  LayoutList,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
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
    reorderCategories,
    toggleCategoryActive,
    deleteCategory,
    refreshBootstrap,
    showToast,
  } = useStore();
  const variants = ["gold", "crimson", "terracotta", "emerald", "indigo", "amber"] as const;
  const formRef = useRef<HTMLFormElement>(null);

  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [reordering, setReordering] = useState(false);

  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [name, setName] = useState("");
  const [shortName, setShortName] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [startingPrice, setStartingPrice] = useState(199);
  const [imageUrl, setImageUrl] = useState("");
  const [catActive, setCatActive] = useState(true);
  const [accentPresetId, setAccentPresetId] = useState<string>("amber");
  const [uploadingCatImg, setUploadingCatImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Media Library state
  const [mediaFiles, setMediaFiles] = useState<MediaAsset[]>([]);
  const [mediaLoading, setMediaLoading] = useState(true);
  const [mediaUploading, setMediaUploading] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
    );
  }, [categories, search]);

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
    setImageUrl(cat.imageUrl || "");
    setCatActive(cat.active !== false);
    const foundPreset = ACCENT_PRESETS.find((p) => p.bg === cat.accentBg);
    setAccentPresetId(foundPreset?.id ?? "amber");
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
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
    setImageUrl("");
    setCatActive(true);
    setAccentPresetId("amber");
  };

  const handleCatImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploadingCatImg(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setErrorMsg(data.error || "Failed to upload category image.");
      } else {
        setImageUrl(String(data.url));
        showToast("Category thumbnail uploaded");
        await loadMedia();
      }
    } catch {
      setErrorMsg("Network error while uploading category image.");
    } finally {
      setUploadingCatImg(false);
      e.target.value = "";
    }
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
      imageUrl: imageUrl.trim() || undefined,
      active: catActive,
      sortOrder: editingCat?.sortOrder ?? categories.length,
    });
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Failed to save category");
      return;
    }
    resetCategoryForm();
  };

  const handleMoveCategory = async (slugToMove: string, dir: -1 | 1) => {
    const idx = categories.findIndex((c) => c.slug === slugToMove);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= categories.length) return;
    const nextSlugs = categories.map((c) => c.slug);
    const [removed] = nextSlugs.splice(idx, 1);
    nextSlugs.splice(target, 0, removed);
    setReordering(true);
    await reorderCategories(nextSlugs);
    setReordering(false);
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
    const slide = (showroom.sliders ?? []).find((s) => s.imageUrl === url);
    if (slide) return `Slider: ${slide.title}`;
    const cat = categories.find((c) => c.imageUrl === url);
    if (cat) return `Category: ${cat.name}`;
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              Category Management
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
              Configure product groups, upload thumbnails, reorder storefront display, and control visibility.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-xl border border-[#EEDCC9] bg-white px-3.5 py-2 text-xs font-bold text-[#1F1D1B]">
              Total: {categories.length}
            </span>
            <button
              type="button"
              onClick={() => {
                resetCategoryForm();
                setTimeout(() => {
                  formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
                }, 40);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white px-4 py-2 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add Category
            </button>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-[#8C8278] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Search categories by name"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search categories by name..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <div className="inline-flex rounded-xl border border-[#EEDCC9] p-1 bg-[#FFF7EE]">
              <button
                type="button"
                aria-label="List view"
                aria-pressed={viewMode === "list"}
                onClick={() => setViewMode("list")}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  viewMode === "list"
                    ? "bg-white text-[#C8430A] shadow-xs"
                    : "text-[#5C554E]"
                }`}
              >
                <LayoutList className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Grid view"
                aria-pressed={viewMode === "grid"}
                onClick={() => setViewMode("grid")}
                className={`p-1.5 rounded-lg cursor-pointer ${
                  viewMode === "grid"
                    ? "bg-white text-[#C8430A] shadow-xs"
                    : "text-[#5C554E]"
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          </div>

          {viewMode === "list" ? (
            <div
              tabIndex={0}
              role="region"
              aria-label="Categories list"
              className="overflow-x-auto"
            >
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F3E5D5] text-[#5C554E] uppercase text-[11px]">
                    <th className="py-2.5 pr-2 font-semibold">Order</th>
                    <th className="py-2.5 pr-3 font-semibold">Image</th>
                    <th className="py-2.5 pr-3 font-semibold">Category Name</th>
                    <th className="py-2.5 pr-3 font-semibold">Slug URL</th>
                    <th className="py-2.5 pr-3 font-semibold">Description</th>
                    <th className="py-2.5 pr-3 font-semibold">Products</th>
                    <th className="py-2.5 pr-3 font-semibold">Status</th>
                    <th className="py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3E5D5]">
                  {filteredCategories.map((cat, idx) => {
                    const globalIdx = categories.findIndex((c) => c.slug === cat.slug);
                    const liveCount = products.filter(
                      (p) => p.categorySlug === cat.slug && p.status === "Published"
                    ).length;
                    const isActive = cat.active !== false;
                    return (
                      <tr key={cat.slug} className={!isActive ? "opacity-65" : ""}>
                        <td className="py-3 pr-2 whitespace-nowrap">
                          <div className="flex flex-col gap-0.5">
                            <button
                              type="button"
                              disabled={globalIdx <= 0 || reordering || Boolean(search.trim())}
                              onClick={() => void handleMoveCategory(cat.slug, -1)}
                              aria-label={`Move ${cat.name} up`}
                              className="h-5 w-5 rounded border border-[#EEDCC9] flex items-center justify-center text-[#5C554E] hover:text-[#C8430A] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={
                                globalIdx < 0 ||
                                globalIdx >= categories.length - 1 ||
                                reordering ||
                                Boolean(search.trim())
                              }
                              onClick={() => void handleMoveCategory(cat.slug, 1)}
                              aria-label={`Move ${cat.name} down`}
                              className="h-5 w-5 rounded border border-[#EEDCC9] flex items-center justify-center text-[#5C554E] hover:text-[#C8430A] disabled:opacity-30 cursor-pointer"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <div className="h-10 w-10 rounded-xl overflow-hidden border border-[#EEDCC9] bg-[#FFF7EE]">
                            {cat.imageUrl ? (
                              <img
                                src={cat.imageUrl}
                                alt={cat.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ProductArtwork
                                categorySlug={cat.slug}
                                variant={variants[idx % variants.length]}
                              />
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-3 font-extrabold text-[#1F1D1B]">{cat.name}</td>
                        <td className="py-3 pr-3 text-[#5C554E] font-mono text-[11px]">{cat.slug}</td>
                        <td className="py-3 pr-3 text-[#5C554E] max-w-xs truncate">
                          {cat.description || "No description"}
                        </td>
                        <td className="py-3 pr-3">
                          <span className="rounded-md bg-[#FFF7EE] border border-[#EEDCC9] px-2 py-0.5 font-bold text-[#1F1D1B]">
                            {liveCount}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <button
                            type="button"
                            onClick={() => void toggleCategoryActive(cat.slug, !isActive)}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold cursor-pointer ${
                              isActive
                                ? "bg-[#DCFCE7] text-[#15803D]"
                                : "bg-[#FEE2E2] text-[#991B1B]"
                            }`}
                          >
                            {isActive ? "Active" : "Disabled"}
                          </button>
                        </td>
                        <td className="py-3 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            onClick={() => handleEditSelect(cat)}
                            aria-label={`Edit ${cat.name}`}
                            className="text-[#5C554E] hover:text-[#C8430A] cursor-pointer p-1"
                          >
                            <Edit3 className="w-3.5 h-3.5 inline" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${cat.name}`}
                            onClick={() => void handleDeleteCategory(cat)}
                            className="text-[#8C8278] hover:text-[#991B1B] cursor-pointer p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5 inline" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredCategories.map((cat, idx) => {
                const allInCat = products.filter((p) => p.categorySlug === cat.slug);
                const liveProducts = allInCat.filter((p) => p.status === "Published");
                const draftCount = allInCat.length - liveProducts.length;
                const minPrice =
                  liveProducts.length > 0
                    ? Math.min(...liveProducts.map((p) => p.price))
                    : cat.startingPrice;
                const isActive = cat.active !== false;

                return (
                  <div
                    key={cat.slug}
                    className={`bg-white rounded-2xl border border-[#EEDCC9] p-4 space-y-3 flex flex-col justify-between ${
                      !isActive ? "opacity-70" : ""
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#F3E5D5]">
                        {cat.imageUrl ? (
                          <img
                            src={cat.imageUrl}
                            alt={cat.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ProductArtwork
                            categorySlug={cat.slug}
                            variant={variants[idx % variants.length]}
                          />
                        )}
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
                          onClick={() => void toggleCategoryActive(cat.slug, !isActive)}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold cursor-pointer ${
                            isActive
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : "bg-[#FEE2E2] text-[#991B1B]"
                          }`}
                        >
                          {isActive ? "Active" : "Disabled"}
                        </button>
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
          )}
        </div>

        <form
          ref={formRef}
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
            <label className="block text-xs font-bold mb-1">
              Category Thumbnail Image (Optional — overrides vector icon)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              {imageUrl && (
                <div className="relative h-12 w-12 rounded-xl overflow-hidden border border-[#EEDCC9]">
                  <img src={imageUrl} alt="Category thumbnail" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    aria-label="Remove category image"
                    onClick={() => setImageUrl("")}
                    className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-white text-[#991B1B] border border-[#EEDCC9] flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8430A] bg-[#FFF7EE] text-[#C8430A] px-3 py-2 text-xs font-bold cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingCatImg ? "Uploading..." : "Upload Image"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleCatImageUpload}
                  className="sr-only"
                />
              </label>
              <input
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="/api/uploads/... or https://..."
                className="flex-1 min-w-[200px] rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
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

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={catActive}
                onChange={(e) => setCatActive(e.target.checked)}
                className="accent-[#15803D]"
              />
              <span>Active &amp; Visible on Storefront</span>
            </label>

            <button
              type="submit"
              disabled={saving || uploadingCatImg}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> {saving ? "Saving..." : "Save Category"}
            </button>
          </div>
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
