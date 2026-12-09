"use client";

import React, { useRef, useState } from "react";
import { Plus, Search, Trash2, Upload, X, ImagePlus } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import type { Product, CategorySlug } from "@/data/store";
import { ProductMedia } from "@/components/FestiveArtwork";
import { formatINR } from "@/lib/utils";

export default function AdminProductsPage() {
  const { products, categories, saveProduct, deleteProduct, showToast } = useStore();
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isNewMode, setIsNewMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const [selectedId, setSelectedId] = useState<string>(products[0]?.id ?? "");
  const [draftProduct, setDraftProduct] = useState<Product | null>(null);

  const editing =
    draftProduct ?? products.find((p) => p.id === selectedId) ?? products[0];

  const setEditing: React.Dispatch<React.SetStateAction<Product>> = (updater) => {
    setDraftProduct((prev) => {
      const base = prev ?? products.find((p) => p.id === selectedId) ?? products[0];
      return typeof updater === "function" ? updater(base) : updater;
    });
  };

  const filtered = products.filter((p) => {
    const matchSearch =
      !search.trim() ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase());
    const matchCat = catFilter === "all" || p.categorySlug === catFilter;
    const matchStatus = statusFilter === "all" || p.status === statusFilter;
    return matchSearch && matchCat && matchStatus;
  });

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const startNewProduct = () => {
    const suffix = Math.floor(100 + Math.random() * 899);
    const defaultCat = categories[0];
    setIsNewMode(true);
    setFormError(null);
    setEditing({
      id: `prod-${Date.now()}`,
      slug: `new-firework-${suffix}`,
      sku: `SVV-NEW-${suffix}`,
      name: "",
      shortDesc: "",
      categorySlug: (defaultCat?.slug ?? "sparklers") as CategorySlug,
      categoryName: defaultCat?.name ?? "Sparklers",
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
      status: "Published",
      rating: 4.9,
      reviewCount: 0,
      artVariant: "gold",
      imageUrl: "",
      galleryImages: [],
      bulkTiers: [
        { minQty: 1, label: "1–9 Boxes", unitPrice: 199 },
        { minQty: 10, label: "10+ Boxes", unitPrice: 179 },
      ],
      specs: [{ label: "Origin", value: "Sivakasi, Tamil Nadu" }],
      reviews: [],
    });
    setTimeout(scrollToForm, 50);
  };

  const uploadImageFile = async (file: File): Promise<string | null> => {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.url) {
      setFormError(data.error || "Image upload failed");
      return null;
    }
    return String(data.url);
  };

  const handlePrimaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setUploading(true);
    const url = await uploadImageFile(file);
    setUploading(false);
    e.target.value = "";
    if (url) {
      setEditing((prev) => ({ ...prev, imageUrl: url }));
      showToast("Primary product image uploaded");
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setFormError(null);
    setUploading(true);
    const uploaded: string[] = [];
    for (const file of files.slice(0, 4)) {
      const url = await uploadImageFile(file);
      if (url) uploaded.push(url);
    }
    setUploading(false);
    e.target.value = "";
    if (uploaded.length > 0) {
      setEditing((prev) => ({
        ...prev,
        galleryImages: [...(prev.galleryImages ?? []), ...uploaded].slice(0, 4),
      }));
      showToast(`Uploaded ${uploaded.length} gallery image(s)`);
    }
  };

  const startEditProduct = (p: Product) => {
    setIsNewMode(false);
    setFormError(null);
    setSelectedId(p.id);
    setDraftProduct(null);
    setTimeout(scrollToForm, 50);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    const cat = categories.find((c) => c.slug === editing.categorySlug);
    const res = await saveProduct({
      ...editing,
      categoryName: cat?.name ?? editing.categoryName,
      shortDesc: editing.shortDesc || editing.overviewBody.slice(0, 120),
    });
    setSaving(false);
    if (!res.ok) {
      setFormError(res.error || "Could not save product.");
      return;
    }
    setIsNewMode(false);
    setSelectedId(editing.id);
    setDraftProduct(null);
  };

  const handleDelete = async (p: Product) => {
    const res = await deleteProduct(p.id);
    if (res.ok && editing.id === p.id) {
      const remaining = products.filter((item) => item.id !== p.id);
      setDraftProduct(null);
      if (remaining[0]) setSelectedId(remaining[0].id);
    }
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              Store &amp; Catalogue Product Management ({products.length})
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
              Manage pricing, inventory stock, specifications, and PESO compliance details.
            </p>
          </div>
          <button
            type="button"
            onClick={startNewProduct}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white px-4 py-2.5 text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add New Product
          </button>
        </div>

        {/* Products Table Card */}
        <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-4">
          <div className="flex flex-wrap gap-3 justify-between">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-[#8C8278] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Search products by name or SKU"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by product name or SKU..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] pl-9 pr-3 py-2 text-xs"
              />
            </div>

            <div className="flex gap-2">
              <select
                aria-label="Filter by category"
                value={catFilter}
                onChange={(e) => setCatFilter(e.target.value)}
                className="rounded-xl border border-[#EEDCC9] bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by publish status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-[#EEDCC9] bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="all">All Statuses</option>
                <option value="Published">Published</option>
                <option value="Draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#F3E5D5] text-[#5C554E]">
                  <th className="py-2.5 font-semibold">Product</th>
                  <th className="py-2.5 font-semibold">SKU</th>
                  <th className="py-2.5 font-semibold">Price / MRP</th>
                  <th className="py-2.5 font-semibold">Stock</th>
                  <th className="py-2.5 font-semibold">Compliance</th>
                  <th className="py-2.5 font-semibold">Status</th>
                  <th className="py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3E5D5]">
                {filtered.map((p) => (
                  <tr
                    key={p.id}
                    className={editing.id === p.id && !isNewMode ? "bg-[#FFF7EE]/70" : ""}
                  >
                    <td className="py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-lg overflow-hidden border border-[#EEDCC9] shrink-0">
                          <ProductMedia product={p} noFallback />
                        </div>
                        <div>
                          <p className="font-bold text-[#1F1D1B]">{p.name}</p>
                          <p className="text-[11px] text-[#5C554E]">{p.categoryName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 font-medium text-[#5C554E]">{p.sku}</td>
                    <td className="py-3">
                      <span className="font-bold text-[#1F1D1B]">{formatINR(p.price)}</span>{" "}
                      <span className="text-[#8C8278] line-through">{formatINR(p.mrp)}</span>
                    </td>
                    <td className="py-3 font-bold">
                      <span className={p.stock <= 12 ? "text-[#B45309]" : "text-[#15803D]"}>
                        {p.stock} boxes
                      </span>
                    </td>
                    <td className="py-3">
                      <span className="rounded-full bg-[#FEE2E2] text-[#991B1B] px-2.5 py-0.5 font-bold">
                        PESO + Green
                      </span>
                    </td>
                    <td className="py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 font-bold ${
                          p.status === "Published"
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-[#F3E5D5] text-[#5C554E]"
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="py-3 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => startEditProduct(p)}
                        className="font-bold text-[#C8430A] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(p)}
                        className="text-[#8C8278] hover:text-[#991B1B] cursor-pointer"
                        aria-label={`Delete ${p.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 6-Section Add / Edit Product Form */}
        <form
          ref={formRef}
          id="product-editor-form"
          onSubmit={handleSave}
          className="bg-white rounded-3xl border border-[#EEDCC9] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-extrabold text-[#1F1D1B]">
              {isNewMode
                ? "Create New Product Listing"
                : `Edit Product: ${editing.name || editing.sku}`}
            </h2>
            {isNewMode && (
              <button
                type="button"
                onClick={() => {
                  setIsNewMode(false);
                  if (products[0]) setEditing(products[0]);
                }}
                className="text-xs font-bold text-[#5C554E] hover:underline cursor-pointer"
              >
                Cancel New Draft
              </button>
            )}
          </div>

          {formError && (
            <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-4 py-2.5 text-xs font-bold">
              {formError}
            </div>
          )}

          {/* 1. Basic Information */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-[#1F1D1B]">1. Basic Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prod-name" className="block text-xs font-bold mb-1">
                  Product Name
                </label>
                <input
                  id="prod-name"
                  required
                  value={editing.name}
                  onChange={(e) => {
                    const nextName = e.target.value;
                    setEditing({
                      ...editing,
                      name: nextName,
                      slug: isNewMode
                        ? nextName
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, "-")
                            .replace(/^-|-$/g, "") || editing.slug
                        : editing.slug,
                    });
                  }}
                  placeholder="e.g., Golden Star Sparklers 50cm"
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
                  onChange={(e) => setEditing({ ...editing, sku: e.target.value })}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="prod-cat" className="block text-xs font-bold mb-1">
                  Category
                </label>
                <select
                  id="prod-cat"
                  value={editing.categorySlug}
                  onChange={(e) =>
                    setEditing({ ...editing, categorySlug: e.target.value as CategorySlug })
                  }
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
                <label htmlFor="prod-mfg" className="block text-xs font-bold mb-1">
                  Manufacturer (Sivakasi)
                </label>
                <input
                  id="prod-mfg"
                  value={editing.manufacturer}
                  onChange={(e) => setEditing({ ...editing, manufacturer: e.target.value })}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 2. Product Images (Admin Upload — No Default Image) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold text-[#1F1D1B]">2. Product Images</h3>
              {uploading && (
                <span className="text-xs font-bold text-[#C8430A]">Uploading image...</span>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {/* Primary Image Slot */}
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
                    onClick={() => setEditing({ ...editing, imageUrl: "" })}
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
                    accept="image/*"
                    onChange={handlePrimaryUpload}
                    className="sr-only"
                  />
                </label>
              )}

              {/* Additional Uploaded Gallery Photos */}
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
                      setEditing({
                        ...editing,
                        galleryImages: (editing.galleryImages ?? []).filter((_, i) => i !== idx),
                      })
                    }
                    className="absolute top-1.5 right-1.5 h-6 w-6 rounded-full bg-white/95 border border-[#EEDCC9] flex items-center justify-center text-[#991B1B] shadow-xs cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}

              {/* Add More Gallery Images */}
              {(editing.galleryImages ?? []).length < 4 && (
                <label
                  htmlFor="prod-gallery-upload"
                  className="aspect-square rounded-2xl border-2 border-dashed border-[#EEDCC9] bg-[#FFF7EE] hover:border-[#C8430A] flex flex-col items-center justify-center gap-1.5 p-3 text-center cursor-pointer transition-colors"
                >
                  <ImagePlus className="w-5 h-5 text-[#5C554E]" />
                  <span className="text-[11px] font-semibold text-[#5C554E]">
                    Add Gallery Photos
                  </span>
                  <input
                    id="prod-gallery-upload"
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleGalleryUpload}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            <div>
              <label htmlFor="prod-image-url" className="block text-xs font-bold mb-1">
                Primary Image URL (auto-filled on upload, or paste URL)
              </label>
              <input
                id="prod-image-url"
                value={editing.imageUrl ?? ""}
                onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                placeholder="/api/uploads/... or https://..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* 3. Pricing & Inventory */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-[#1F1D1B]">3. Pricing &amp; Inventory</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="prod-mrp" className="block text-xs font-bold mb-1">
                  MRP (₹)
                </label>
                <input
                  id="prod-mrp"
                  type="number"
                  min={1}
                  value={editing.mrp}
                  onChange={(e) => setEditing({ ...editing, mrp: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="prod-price" className="block text-xs font-bold mb-1">
                  Selling Price (₹)
                </label>
                <input
                  id="prod-price"
                  type="number"
                  min={1}
                  value={editing.price}
                  onChange={(e) => setEditing({ ...editing, price: Number(e.target.value) })}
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
                  onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 4. Specifications & Description */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-[#1F1D1B]">
              4. Product Specifications &amp; Description
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="prod-pack" className="block text-xs font-bold mb-1">
                  Pack Contents
                </label>
                <input
                  id="prod-pack"
                  value={editing.packContents}
                  onChange={(e) => setEditing({ ...editing, packContents: e.target.value })}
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
                  onChange={(e) => setEditing({ ...editing, burnDuration: e.target.value })}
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
                  onChange={(e) => setEditing({ ...editing, recommendedAge: e.target.value })}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label htmlFor="prod-short" className="block text-xs font-bold mb-1">
                Short Card Tagline
              </label>
              <input
                id="prod-short"
                value={editing.shortDesc}
                onChange={(e) => setEditing({ ...editing, shortDesc: e.target.value })}
                placeholder="Shown on product grid cards..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="prod-desc" className="block text-xs font-bold mb-1">
                Product Description
              </label>
              <textarea
                id="prod-desc"
                rows={2}
                value={editing.overviewBody}
                onChange={(e) => setEditing({ ...editing, overviewBody: e.target.value })}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* 5. Safety & PESO Compliance */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-[#1F1D1B]">
              5. Safety &amp; PESO Compliance
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prod-peso" className="block text-xs font-bold mb-1">
                  PESO Approval / Batch Ref
                </label>
                <input
                  id="prod-peso"
                  value={editing.pesoBatchRef}
                  onChange={(e) => setEditing({ ...editing, pesoBatchRef: e.target.value })}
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
                  onChange={(e) => setEditing({ ...editing, safetyInstruction: e.target.value })}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 6. Search & SEO Metadata */}
          <div className="space-y-3">
            <h3 className="text-sm font-extrabold text-[#1F1D1B]">6. Search &amp; SEO Metadata</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prod-slug" className="block text-xs font-bold mb-1">
                  URL Slug
                </label>
                <input
                  id="prod-slug"
                  required
                  value={editing.slug}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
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

          {/* Bottom Publish Bar */}
          <div className="pt-4 border-t border-[#F3E5D5] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-5 text-xs font-semibold">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.status === "Published"}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      status: e.target.checked ? "Published" : "Draft",
                    })
                  }
                  className="accent-[#C8430A]"
                />
                <span>Published in Store &amp; Catalogue</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.featured}
                  onChange={(e) => setEditing({ ...editing, featured: e.target.checked })}
                  className="accent-[#C8430A]"
                />
                <span>Feature on Homepage</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-6 py-3 cursor-pointer"
            >
              {saving ? "SAVING..." : "SAVE PRODUCT LISTING"}
            </button>
          </div>
        </form>
      </div>
    </AdminShell>
  );
}
