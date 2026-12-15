"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Plus,
  Search,
  Trash2,
  Upload,
  X,
  ImagePlus,
  Eye,
  EyeOff,
  Sparkles,
  Tag,
  FolderPlus,
  Download,
  Star,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import type { Product, CategorySlug } from "@/data/store";
import { ProductMedia } from "@/components/FestiveArtwork";
import { discountPercent, formatINR, slugify } from "@/lib/utils";

export default function AdminProductsPage() {
  const {
    products,
    categories,
    saveProduct,
    deleteProduct,
    deleteProductReview,
    saveCategory,
    refreshBootstrap,
    showToast,
  } = useStore();
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [isNewMode, setIsNewMode] = useState(false);
  const [prodSlugTouched, setProdSlugTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // Quick Add Category modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatSlug, setNewCatSlug] = useState("");
  const [newCatSlugTouched, setNewCatSlugTouched] = useState(false);
  const [newCatDesc, setNewCatDesc] = useState("");
  const [newCatPrice, setNewCatPrice] = useState(199);
  const [savingCat, setSavingCat] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);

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
    setProdSlugTouched(false);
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

  const startEditProduct = (p: Product) => {
    setIsNewMode(false);
    setProdSlugTouched(false);
    setFormError(null);
    setSelectedId(p.id);
    setDraftProduct(null);
    setTimeout(scrollToForm, 50);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (editing.price <= 0 || editing.mrp <= 0 || editing.price > editing.mrp) {
      setFormError("MRP and Selling Price must be > 0, and Selling Price cannot exceed MRP.");
      return;
    }
    setSaving(true);
    const cat = categories.find((c) => c.slug === editing.categorySlug);
    const clampedTiers = (editing.bulkTiers ?? []).map((tier) => ({
      ...tier,
      unitPrice: Math.min(editing.price, Math.max(1, tier.unitPrice || editing.price)),
    }));
    const res = await saveProduct({
      ...editing,
      bulkTiers: clampedTiers,
      categoryName: cat?.name ?? editing.categoryName,
      shortDesc: editing.shortDesc || editing.overviewBody.slice(0, 120),
    });
    setSaving(false);
    if (!res.ok) {
      setFormError(res.error || "Could not save product.");
      return;
    }
    setIsNewMode(false);
    setProdSlugTouched(false);
    setSelectedId(editing.id);
    setDraftProduct(null);
  };

  const handleDelete = async (p: Product) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Delete "${p.name}" (${p.sku}) permanently?`)
    ) {
      return;
    }
    const res = await deleteProduct(p.id);
    if (res.ok && editing?.id === p.id) {
      const remaining = products.filter((item) => item.id !== p.id);
      setDraftProduct(null);
      if (remaining[0]) setSelectedId(remaining[0].id);
    }
  };

  const handleToggleVisibility = async (p: Product) => {
    setTogglingId(p.id);
    const nextStatus: Product["status"] = p.status === "Published" ? "Draft" : "Published";
    const res = await saveProduct({ ...p, status: nextStatus });
    setTogglingId(null);
    if (res.ok && editing.id === p.id && !isNewMode) {
      setDraftProduct((prev) => (prev ? { ...prev, status: nextStatus } : null));
    }
  };

  const handleQuickCategoryChange = async (p: Product, nextSlug: string) => {
    const cat = categories.find((c) => c.slug === nextSlug);
    if (!cat || cat.slug === p.categorySlug) return;
    setTogglingId(p.id);
    const res = await saveProduct({
      ...p,
      categorySlug: cat.slug,
      categoryName: cat.name,
    });
    setTogglingId(null);
    if (res.ok && editing.id === p.id && !isNewMode) {
      setDraftProduct((prev) =>
        prev ? { ...prev, categorySlug: cat.slug, categoryName: cat.name } : null
      );
    }
  };

  const handleQuickAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newCatName.trim();
    const trimmedSlug = (
      newCatSlug.trim() ||
      trimmedName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    ) as CategorySlug;
    if (!trimmedName || !trimmedSlug) return;
    setCatError(null);
    setSavingCat(true);
    const res = await saveCategory({
      name: trimmedName,
      slug: trimmedSlug,
      isNew: true,
      shortName: trimmedName,
      ctaLabel: `Explore ${trimmedName}`,
      description: newCatDesc.trim() || `${trimmedName} fireworks collection.`,
      startingPrice: newCatPrice,
      productCount: 0,
    });
    setSavingCat(false);
    if (!res.ok) {
      setCatError(res.error || "Could not create category");
      return;
    }
    const savedSlug = res.category?.slug ?? trimmedSlug;
    const savedName = res.category?.name ?? trimmedName;
    if (editing) {
      setEditing((prev) => ({
        ...prev,
        categorySlug: savedSlug,
        categoryName: savedName,
      }));
    }
    setNewCatName("");
    setNewCatSlug("");
    setNewCatSlugTouched(false);
    setNewCatDesc("");
    setNewCatPrice(199);
    setCatModalOpen(false);
  };

  const currentDiscountPct = editing ? discountPercent(editing.mrp, editing.price) : 0;

  const filteredIds = filtered.map((p) => p.id);
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedBulkIds.includes(id));

  const toggleBulkSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedBulkIds((prev) => prev.filter((id) => !filteredIds.includes(id)));
    } else {
      setSelectedBulkIds((prev) => Array.from(new Set([...prev, ...filteredIds])));
    }
  };

  const runBulkAction = async (mode: "publish" | "hide" | "restock10") => {
    if (selectedBulkIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await fetch("/api/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: selectedBulkIds,
          action: mode === "restock10" ? "restock" : mode,
          ...(mode === "restock10" ? { delta: 10 } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast(data.error || "Bulk update failed");
        return;
      }
      await refreshBootstrap();
      setSelectedBulkIds([]);
      showToast(`Updated ${data.updatedCount ?? selectedBulkIds.length} product(s)`);
    } catch {
      showToast("Network error during bulk update");
    } finally {
      setBulkBusy(false);
    }
  };

  const handleExportProductsCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const header = ["ID", "SKU", "Name", "Category", "MRP", "Price", "Stock", "Status", "PESO", "Green"];
    const rows = filtered.map((p) =>
      [p.id, p.sku, p.name, p.categoryName, p.mrp, p.price, p.stock, p.status, p.pesoCompliant, p.greenCracker]
        .map(esc)
        .join(",")
    );
    const csv = [header.map(esc).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "svv-products.csv";
    a.click();
    URL.revokeObjectURL(url);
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
              Hide/unhide products, change or add categories, set product discounts, and manage PESO inventory.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/coupons#special-offer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-white hover:border-[#C8430A] text-[#1F1D1B] px-3.5 py-2.5 text-xs font-bold"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C8430A]" /> Homepage Diwali Offer
            </Link>
            <Link
              href="/admin/coupons#coupons-section"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-white hover:border-[#C8430A] text-[#1F1D1B] px-3.5 py-2.5 text-xs font-bold"
            >
              <Tag className="w-3.5 h-3.5 text-[#C8430A]" /> Product Coupons
            </Link>
            <button
              type="button"
              onClick={() => setCatModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8430A] bg-white hover:bg-[#FEECE2] text-[#C8430A] px-3.5 py-2.5 text-xs font-bold cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" /> Add Category
            </button>
            <button
              type="button"
              onClick={startNewProduct}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white px-4 py-2.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add New Product
            </button>
          </div>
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

            <div className="flex flex-wrap gap-2">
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
                <option value="Published">Visible (Published)</option>
                <option value="Draft">Hidden (Draft)</option>
              </select>

              <button
                type="button"
                onClick={handleExportProductsCsv}
                disabled={filtered.length === 0}
                className="inline-flex items-center gap-1 rounded-xl border border-[#EEDCC9] bg-white hover:border-[#C8430A] px-3 py-2 text-xs font-bold text-[#1F1D1B] cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-[#C8430A]" /> CSV
              </button>
            </div>
          </div>

          {selectedBulkIds.length > 0 && (
            <div className="rounded-xl bg-[#FFF7EE] border border-[#EEDCC9] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#1F1D1B]">
                {selectedBulkIds.length} product(s) selected
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void runBulkAction("publish")}
                  className="rounded-lg bg-[#DCFCE7] text-[#15803D] px-3 py-1.5 font-bold cursor-pointer disabled:opacity-50"
                >
                  Publish Selected
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void runBulkAction("hide")}
                  className="rounded-lg bg-[#FEE2E2] text-[#991B1B] px-3 py-1.5 font-bold cursor-pointer disabled:opacity-50"
                >
                  Hide Selected
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void runBulkAction("restock10")}
                  className="rounded-lg bg-white border border-[#EEDCC9] text-[#1F1D1B] px-3 py-1.5 font-bold cursor-pointer disabled:opacity-50"
                >
                  +10 Stock Each
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedBulkIds([])}
                  className="text-[#5C554E] hover:underline font-semibold cursor-pointer"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#F3E5D5] text-[#5C554E]">
                  <th className="py-2.5 pr-2 w-7">
                    <input
                      type="checkbox"
                      aria-label="Select all visible products"
                      checked={allFilteredSelected}
                      onChange={toggleBulkSelectAll}
                      className="accent-[#C8430A]"
                    />
                  </th>
                  <th className="py-2.5 font-semibold">Product</th>
                  <th className="py-2.5 font-semibold">Category</th>
                  <th className="py-2.5 font-semibold">Price / Discount</th>
                  <th className="py-2.5 font-semibold">Stock</th>
                  <th className="py-2.5 font-semibold">Visibility</th>
                  <th className="py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3E5D5]">
                {filtered.map((p) => {
                  const pctOff = discountPercent(p.mrp, p.price);
                  const isHidden = p.status !== "Published";
                  const hasKnownCat = categories.some((c) => c.slug === p.categorySlug);
                  const isChecked = selectedBulkIds.includes(p.id);
                  return (
                    <tr
                      key={p.id}
                      className={`${editing?.id === p.id && !isNewMode ? "bg-[#FFF7EE]/70" : ""} ${isHidden ? "opacity-70" : ""}`}
                    >
                      <td className="py-3 pr-2">
                        <input
                          type="checkbox"
                          aria-label={`Select ${p.name}`}
                          checked={isChecked}
                          onChange={(e) =>
                            setSelectedBulkIds((prev) =>
                              e.target.checked
                                ? [...prev, p.id]
                                : prev.filter((id) => id !== p.id)
                            )
                          }
                          className="accent-[#C8430A]"
                        />
                      </td>
                      <td className="py-3 pr-2">
                        <div className="flex items-center gap-2.5">
                          <div className="h-9 w-9 rounded-lg overflow-hidden border border-[#EEDCC9] shrink-0">
                            <ProductMedia product={p} noFallback />
                          </div>
                          <div>
                            <p className="font-bold text-[#1F1D1B]">{p.name}</p>
                            <p className="text-[11px] text-[#5C554E]">{p.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 pr-2">
                        <select
                          aria-label={`Change category for ${p.name}`}
                          disabled={togglingId === p.id}
                          value={p.categorySlug}
                          onChange={(e) => void handleQuickCategoryChange(p, e.target.value)}
                          className="rounded-lg border border-[#EEDCC9] bg-[#FFF7EE] px-2 py-1 text-[11px] font-semibold text-[#1F1D1B] cursor-pointer"
                        >
                          {!hasKnownCat && (
                            <option value={p.categorySlug}>
                              {p.categoryName || p.categorySlug}
                            </option>
                          )}
                          {categories.map((c) => (
                            <option key={c.slug} value={c.slug}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-2">
                        <span className="font-bold text-[#1F1D1B]">{formatINR(p.price)}</span>{" "}
                        <span className="text-[#8C8278] line-through">{formatINR(p.mrp)}</span>
                        {pctOff > 0 && (
                          <span className="ml-1.5 rounded-full bg-[#DCFCE7] text-[#15803D] px-2 py-0.5 text-[10px] font-bold">
                            {pctOff}% OFF
                          </span>
                        )}
                      </td>
                      <td className="py-3 pr-2 font-bold">
                        <span className={p.stock <= 12 ? "text-[#B45309]" : "text-[#15803D]"}>
                          {p.stock} boxes
                        </span>
                      </td>
                      <td className="py-3 pr-2">
                        <button
                          type="button"
                          disabled={togglingId === p.id}
                          onClick={() => void handleToggleVisibility(p)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                            p.status === "Published"
                              ? "bg-[#DCFCE7] text-[#15803D] hover:bg-[#BBF7D0]"
                              : "bg-[#FEE2E2] text-[#991B1B] hover:bg-[#FECACA]"
                          }`}
                          title={
                            p.status === "Published"
                              ? "Click to hide from store"
                              : "Click to unhide and publish to store"
                          }
                        >
                          {p.status === "Published" ? (
                            <>
                              <Eye className="w-3 h-3" /> Visible
                            </>
                          ) : (
                            <>
                              <EyeOff className="w-3 h-3" /> Hidden
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-3 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => startEditProduct(p)}
                          className="font-bold text-[#C8430A] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleVisibility(p)}
                          disabled={togglingId === p.id}
                          className="font-semibold text-[#5C554E] hover:text-[#1F1D1B] cursor-pointer"
                        >
                          {p.status === "Published" ? "Hide" : "Unhide"}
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
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* 6-Section Add / Edit Product Form */}
        {!editing ? (
          <div className="bg-white rounded-3xl border border-[#EEDCC9] p-8 text-center space-y-3">
            <p className="text-sm font-bold text-[#1F1D1B]">No products in catalogue yet</p>
            <button
              type="button"
              onClick={startNewProduct}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] text-white px-5 py-2.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add First Product
            </button>
          </div>
        ) : (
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
                  setSelectedId(products[0]?.id ?? "");
                  setDraftProduct(null);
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
                      slug:
                        isNewMode && !prodSlugTouched
                          ? slugify(nextName) || editing.slug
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
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="prod-cat" className="block text-xs font-bold">
                    Category
                  </label>
                  <div className="flex items-center gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setCatModalOpen(true)}
                      className="font-bold text-[#C8430A] hover:underline cursor-pointer"
                    >
                      + Add Category
                    </button>
                    <Link href="/admin/categories" className="text-[#5C554E] hover:underline">
                      Manage All
                    </Link>
                  </div>
                </div>
                <select
                  id="prod-cat"
                  value={editing.categorySlug}
                  onChange={(e) => {
                    const nextSlug = e.target.value as CategorySlug;
                    const found = categories.find((c) => c.slug === nextSlug);
                    setEditing({
                      ...editing,
                      categorySlug: nextSlug,
                      categoryName: found?.name ?? editing.categoryName,
                    });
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
                    accept="image/png,image/jpeg,image/webp,image/gif"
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
                    accept="image/png,image/jpeg,image/webp,image/gif"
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

          {/* 3. Pricing, Discounts & Inventory */}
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
                    const nextPrice = Math.max(1, Math.round(editing.mrp * (1 - pct / 100)));
                    setEditing({
                      ...editing,
                      price: nextPrice,
                      bulkTiers: (editing.bulkTiers ?? []).map((tier) =>
                        tier.minQty === 1
                          ? { ...tier, unitPrice: nextPrice }
                          : tier.unitPrice > nextPrice
                            ? { ...tier, unitPrice: nextPrice }
                            : tier
                      ),
                    });
                  }}
                  onBlur={() => {
                    if (editing.price <= 0) return;
                    setEditing((prev) => ({
                      ...prev,
                      bulkTiers: (prev.bulkTiers ?? []).map((tier) =>
                        tier.unitPrice > prev.price ? { ...tier, unitPrice: prev.price } : tier
                      ),
                    }));
                  }}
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
                  onChange={(e) => {
                    const nextPrice = Number(e.target.value);
                    setEditing({
                      ...editing,
                      price: nextPrice,
                      bulkTiers:
                        nextPrice > 0
                          ? (editing.bulkTiers ?? []).map((tier) =>
                              tier.minQty === 1
                                ? { ...tier, unitPrice: nextPrice }
                                : tier.unitPrice > nextPrice
                                  ? { ...tier, unitPrice: nextPrice }
                                  : tier
                            )
                          : editing.bulkTiers,
                    });
                  }}
                  onBlur={() => {
                    if (editing.price <= 0) return;
                    setEditing((prev) => ({
                      ...prev,
                      bulkTiers: (prev.bulkTiers ?? []).map((tier) =>
                        tier.unitPrice > prev.price ? { ...tier, unitPrice: prev.price } : tier
                      ),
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
                  onChange={(e) => setEditing({ ...editing, stock: Number(e.target.value) })}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-2xl bg-[#FFF7EE] border border-[#EEDCC9] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-[#1F1D1B]">
                    Bulk Quantity Tier Discounts
                  </p>
                  <p className="text-[11px] text-[#5C554E]">
                    Automatic unit price discounts when customers buy multiple boxes (or configure{" "}
                    <Link href="/admin/coupons#coupons-section" className="font-bold text-[#C8430A] hover:underline">
                      Product Coupon Codes
                    </Link>
                    ).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const existingTiers = editing.bulkTiers ?? [];
                    const maxQty = existingTiers.reduce(
                      (m, t) => Math.max(m, t.minQty),
                      0
                    );
                    const nextMinQty = maxQty < 10 ? 10 : maxQty + 10;
                    setEditing({
                      ...editing,
                      bulkTiers: [
                        ...existingTiers,
                        {
                          minQty: nextMinQty,
                          label: `${nextMinQty}+ Boxes`,
                          unitPrice: Math.max(1, Math.round(editing.price * 0.9)),
                        },
                      ],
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
                          const next = [...(editing.bulkTiers ?? [])];
                          const val = e.target.value === "" ? 0 : Math.max(0, Number(e.target.value) || 0);
                          next[idx] = { ...tier, minQty: val };
                          setEditing({ ...editing, bulkTiers: next });
                        }}
                        onBlur={() => {
                          if (tier.minQty >= 1) return;
                          const next = [...(editing.bulkTiers ?? [])];
                          next[idx] = { ...tier, minQty: 1 };
                          setEditing({ ...editing, bulkTiers: next });
                        }}
                        placeholder="Min Qty"
                        className="col-span-3 rounded-lg border border-[#EEDCC9] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        aria-label={`Tier ${idx + 1} label`}
                        value={tier.label}
                        onChange={(e) => {
                          const next = [...(editing.bulkTiers ?? [])];
                          next[idx] = { ...tier, label: e.target.value };
                          setEditing({ ...editing, bulkTiers: next });
                        }}
                        placeholder="e.g., 10+ Boxes"
                        className="col-span-5 rounded-lg border border-[#EEDCC9] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="number"
                        min={1}
                        aria-label={`Tier ${idx + 1} unit price`}
                        value={tier.unitPrice || ""}
                        onChange={(e) => {
                          const next = [...(editing.bulkTiers ?? [])];
                          const val = e.target.value === "" ? 0 : Math.max(0, Number(e.target.value) || 0);
                          next[idx] = { ...tier, unitPrice: val };
                          setEditing({ ...editing, bulkTiers: next });
                        }}
                        onBlur={() => {
                          if (tier.unitPrice >= 1) return;
                          const next = [...(editing.bulkTiers ?? [])];
                          next[idx] = { ...tier, unitPrice: Math.max(1, editing.price || 1) };
                          setEditing({ ...editing, bulkTiers: next });
                        }}
                        placeholder="Unit ₹"
                        className="col-span-3 rounded-lg border border-[#EEDCC9] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        aria-label={`Remove tier ${idx + 1}`}
                        onClick={() =>
                          setEditing({
                            ...editing,
                            bulkTiers: (editing.bulkTiers ?? []).filter((_, i) => i !== idx),
                          })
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prod-sound" className="block text-xs font-bold mb-1">
                  Sound Profile
                </label>
                <input
                  id="prod-sound"
                  value={editing.soundProfile}
                  onChange={(e) => setEditing({ ...editing, soundProfile: e.target.value })}
                  placeholder="e.g., Silent Visual, Crackling, High Aerial Burst"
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
                    setEditing({
                      ...editing,
                      artVariant: e.target.value as Product["artVariant"],
                    })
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
              <label htmlFor="prod-overview-title" className="block text-xs font-bold mb-1">
                Overview Headline
              </label>
              <input
                id="prod-overview-title"
                value={editing.overviewTitle}
                onChange={(e) => setEditing({ ...editing, overviewTitle: e.target.value })}
                placeholder="Festive Sivakasi Selection"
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

            <div className="rounded-2xl bg-[#FFF7EE] border border-[#EEDCC9] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold text-[#1F1D1B]">
                  Specification Table Rows
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setEditing({
                      ...editing,
                      specs: [...(editing.specs ?? []), { label: "", value: "" }],
                    })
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
                        onChange={(e) => {
                          const next = [...(editing.specs ?? [])];
                          next[idx] = { ...sp, label: e.target.value };
                          setEditing({ ...editing, specs: next });
                        }}
                        placeholder="Label (e.g., Origin)"
                        className="col-span-5 rounded-lg border border-[#EEDCC9] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <input
                        aria-label={`Spec ${idx + 1} value`}
                        value={sp.value}
                        onChange={(e) => {
                          const next = [...(editing.specs ?? [])];
                          next[idx] = { ...sp, value: e.target.value };
                          setEditing({ ...editing, specs: next });
                        }}
                        placeholder="Value (e.g., Sivakasi, TN)"
                        className="col-span-6 rounded-lg border border-[#EEDCC9] bg-white px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        aria-label={`Remove spec ${idx + 1}`}
                        onClick={() =>
                          setEditing({
                            ...editing,
                            specs: (editing.specs ?? []).filter((_, i) => i !== idx),
                          })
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
            <h3 className="text-sm font-extrabold text-[#1F1D1B]">
              5. Safety &amp; PESO Compliance
            </h3>
            <div className="flex flex-wrap gap-5 text-xs font-semibold">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.pesoCompliant}
                  onChange={(e) => setEditing({ ...editing, pesoCompliant: e.target.checked })}
                  className="accent-[#15803D]"
                />
                <span>PESO Approved / Compliant</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.greenCracker}
                  onChange={(e) => setEditing({ ...editing, greenCracker: e.target.checked })}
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
                  onChange={(e) => {
                    setProdSlugTouched(true);
                    setEditing({ ...editing, slug: e.target.value });
                  }}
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
              disabled={saving || uploading}
              className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-6 py-3 cursor-pointer"
            >
              {saving ? "SAVING..." : uploading ? "UPLOADING IMAGE..." : "SAVE PRODUCT LISTING"}
            </button>
          </div>
        </form>
        )}

        {/* Customer Reviews Moderation for Selected Product */}
        {editing && !isNewMode && (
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

      {/* Quick Add Category Dialog */}
      <Dialog.Root
        open={catModalOpen}
        onOpenChange={(open) => {
          setCatModalOpen(open);
          if (!open) setCatError(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[92vw] max-w-md bg-white rounded-3xl border border-[#EEDCC9] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <Dialog.Title className="font-extrabold text-base text-[#1F1D1B]">
                Add New Category
              </Dialog.Title>
              <Dialog.Close className="h-8 w-8 rounded-full border border-[#EEDCC9] flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </Dialog.Close>
            </div>
            {catError && (
              <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3 py-2 text-xs font-bold">
                {catError}
              </div>
            )}
            <form onSubmit={handleQuickAddCategory} className="space-y-3">
              <div>
                <label htmlFor="quick-cat-name" className="block text-xs font-bold mb-1">
                  Category Name
                </label>
                <input
                  id="quick-cat-name"
                  required
                  value={newCatName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewCatName(val);
                    if (!newCatSlugTouched) {
                      setNewCatSlug(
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="quick-cat-slug" className="block text-xs font-bold mb-1">
                    URL Slug
                  </label>
                  <input
                    id="quick-cat-slug"
                    required
                    value={newCatSlug}
                    onChange={(e) => {
                      setNewCatSlugTouched(true);
                      setNewCatSlug(e.target.value);
                    }}
                    placeholder="sky-shots"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="quick-cat-price" className="block text-xs font-bold mb-1">
                    Starting Price (₹)
                  </label>
                  <input
                    id="quick-cat-price"
                    type="number"
                    min={1}
                    value={newCatPrice}
                    onChange={(e) => setNewCatPrice(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="quick-cat-desc" className="block text-xs font-bold mb-1">
                  Short Description
                </label>
                <input
                  id="quick-cat-desc"
                  value={newCatDesc}
                  onChange={(e) => setNewCatDesc(e.target.value)}
                  placeholder="Multi-shot aerial comets and festive sky displays."
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={savingCat}
                className="w-full rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs py-2.5 cursor-pointer"
              >
                {savingCat ? "Creating Category..." : "Create & Select Category"}
              </button>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </AdminShell>
  );
}
