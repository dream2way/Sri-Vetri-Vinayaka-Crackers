"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  Box,
  Download,
  Edit3,
  FolderPlus,
  LayoutGrid,
  LayoutList,
  Minus,
  PackageX,
  Plus,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Warehouse,
  X,
} from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminProductForm, createBlankProduct } from "@/components/AdminProductForm";
import { useStore } from "@/context/StoreContext";
import type { CategorySlug, Product } from "@/data/store";
import { ProductMedia } from "@/components/FestiveArtwork";
import { discountPercent, formatINR } from "@/lib/utils";

type StockLevelTab = "all" | "in_stock" | "low_stock" | "out_of_stock";
type AdminProductSort = "custom" | "price_asc" | "price_desc" | "stock_asc" | "name_asc";

export default function AdminProductsPage() {
  const {
    products,
    categories,
    saveProduct,
    setProductStockExact,
    deleteProduct,
    saveCategory,
    refreshBootstrap,
    showToast,
  } = useStore();

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [stockTab, setStockTab] = useState<StockLevelTab>("all");
  const [sortBy, setSortBy] = useState<AdminProductSort>("custom");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");

  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [isNewMode, setIsNewMode] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [stockBusyId, setStockBusyId] = useState<string | null>(null);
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

  const kpiStats = useMemo(() => {
    const storeProducts = products.filter((p) => p.status === "Published").length;
    const internalStock = products.filter((p) => p.status === "Internal").length;
    const lowStock = products.filter((p) => p.stock > 0 && p.stock <= 12).length;
    const outOfStock = products.filter((p) => p.stock <= 0).length;
    return { storeProducts, internalStock, lowStock, outOfStock };
  }, [products]);

  const filtered = useMemo(() => {
    const list = products.filter((p) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.subCategory || "").toLowerCase().includes(q);
      const matchCat = catFilter === "all" || p.categorySlug === catFilter;
      const matchStatus = statusFilter === "all" || p.status === statusFilter;
      const matchStock =
        stockTab === "all"
          ? true
          : stockTab === "in_stock"
            ? p.stock > 12
            : stockTab === "low_stock"
              ? p.stock > 0 && p.stock <= 12
              : p.stock <= 0;
      return matchSearch && matchCat && matchStatus && matchStock;
    });

    if (sortBy === "price_asc") return [...list].sort((a, b) => a.price - b.price);
    if (sortBy === "price_desc") return [...list].sort((a, b) => b.price - a.price);
    if (sortBy === "stock_asc") return [...list].sort((a, b) => a.stock - b.stock);
    if (sortBy === "name_asc") return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return [...list].sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999));
  }, [products, search, catFilter, statusFilter, stockTab, sortBy]);

  const scrollToForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const startNewProduct = () => {
    setIsNewMode(true);
    setDraftProduct(createBlankProduct(categories));
    setTimeout(scrollToForm, 50);
  };

  const startEditProduct = (p: Product) => {
    setIsNewMode(false);
    setSelectedId(p.id);
    setDraftProduct(null);
    setTimeout(scrollToForm, 50);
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

  const handleChangeVisibility = async (p: Product, nextStatus: Product["status"]) => {
    setTogglingId(p.id);
    const res = await saveProduct({ ...p, status: nextStatus });
    setTogglingId(null);
    if (res.ok && editing?.id === p.id && !isNewMode) {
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
    if (res.ok && editing?.id === p.id && !isNewMode) {
      setDraftProduct((prev) =>
        prev ? { ...prev, categorySlug: cat.slug, categoryName: cat.name } : null
      );
    }
  };

  const handleInlineStock = async (p: Product, nextStock: number) => {
    const clamped = Math.max(0, Math.floor(nextStock));
    if (clamped === p.stock) return;
    setStockBusyId(p.id);
    await setProductStockExact(p.id, clamped);
    setStockBusyId(null);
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

  const runBulkAction = async (mode: "publish" | "hide" | "internal" | "restock10") => {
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
    const header = [
      "ID",
      "SKU",
      "Name",
      "Category",
      "Sub Category",
      "MRP",
      "Price",
      "Stock",
      "Status",
      "Highlight",
      "PESO",
      "Green",
    ];
    const rows = filtered.map((p) =>
      [
        p.id,
        p.sku,
        p.name,
        p.categoryName,
        p.subCategory || "",
        p.mrp,
        p.price,
        p.stock,
        p.status,
        p.highlightBadge || "",
        p.pesoCompliant,
        p.greenCracker,
      ]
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
              Products &amp; Inventory ({products.length})
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
              Manage storefront products, internal warehouse-only stock, inline quantities, and discounts.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/admin/sliders"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-white hover:border-[#C8430A] text-[#1F1D1B] px-3.5 py-2.5 text-xs font-bold"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C8430A]" /> Store Sliders
            </Link>
            <Link
              href="/admin/coupons#coupons-section"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-white hover:border-[#C8430A] text-[#1F1D1B] px-3.5 py-2.5 text-xs font-bold"
            >
              <Tag className="w-3.5 h-3.5 text-[#C8430A]" /> Coupons
            </Link>
            <button
              type="button"
              onClick={() => setCatModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8430A] bg-white hover:bg-[#FEECE2] text-[#C8430A] px-3.5 py-2.5 text-xs font-bold cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" /> Add Category
            </button>
            <Link
              href="/admin/products/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white px-4 py-2.5 text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> Add Product
            </Link>
          </div>
        </div>

        {/* 4 Inventory KPI Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#5C554E] font-medium">
              <span>Store Products</span>
              <Box className="w-4 h-4 text-[#2563EB]" />
            </div>
            <p className="text-2xl font-extrabold text-[#1F1D1B]">{kpiStats.storeProducts}</p>
            <p className="text-[11px] font-semibold text-[#15803D]">Active public items</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#5C554E] font-medium">
              <span>Internal Stock</span>
              <Warehouse className="w-4 h-4 text-[#D97706]" />
            </div>
            <p className="text-2xl font-extrabold text-[#1F1D1B]">{kpiStats.internalStock}</p>
            <p className="text-[11px] font-semibold text-[#5C554E]">Warehouse only</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#5C554E] font-medium">
              <span>Low Stock</span>
              <AlertTriangle className="w-4 h-4 text-[#B45309]" />
            </div>
            <p className="text-2xl font-extrabold text-[#1F1D1B]">{kpiStats.lowStock}</p>
            <p className="text-[11px] font-semibold text-[#B45309]">Reorder soon (1–12 boxes)</p>
          </div>

          <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#5C554E] font-medium">
              <span>Out of Stock</span>
              <PackageX className="w-4 h-4 text-[#DC2626]" />
            </div>
            <p className="text-2xl font-extrabold text-[#1F1D1B]">{kpiStats.outOfStock}</p>
            <p className="text-[11px] font-semibold text-[#DC2626]">Empty items</p>
          </div>
        </div>

        {/* Products Table / Grid Card */}
        <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-4">
          <div className="flex flex-wrap gap-3 justify-between items-center">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-[#8C8278] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Search products by name or SKU"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search items, SKU, subcategory..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] pl-9 pr-3 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-2 items-center">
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
                aria-label="Filter by visibility status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-xl border border-[#EEDCC9] bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="all">All Visibility</option>
                <option value="Published">Active (Store)</option>
                <option value="Internal">Internal Stock</option>
                <option value="Draft">Disabled (Draft)</option>
              </select>

              <select
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as AdminProductSort)}
                className="rounded-xl border border-[#EEDCC9] bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="custom">Sort: Custom Order</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="stock_asc">Stock: Low to High</option>
                <option value="name_asc">Name: A to Z</option>
              </select>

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
                  <LayoutList className="w-3.5 h-3.5" />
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
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>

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

          {/* Stock-Level Quick Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {(
              [
                { id: "all", label: "All Levels" },
                { id: "in_stock", label: "In Stock" },
                { id: "low_stock", label: "Low Stock" },
                { id: "out_of_stock", label: "Out of Stock" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStockTab(tab.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer transition-colors ${
                  stockTab === tab.id
                    ? "bg-[#1F1D1B] text-white"
                    : "bg-[#FFF7EE] border border-[#EEDCC9] text-[#5C554E] hover:text-[#1F1D1B]"
                }`}
              >
                {tab.label}
              </button>
            ))}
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
                  onClick={() => void runBulkAction("internal")}
                  className="rounded-lg bg-[#FEF3C7] text-[#92400E] px-3 py-1.5 font-bold cursor-pointer disabled:opacity-50"
                >
                  Move to Internal
                </button>
                <button
                  type="button"
                  disabled={bulkBusy}
                  onClick={() => void runBulkAction("hide")}
                  className="rounded-lg bg-[#FEE2E2] text-[#991B1B] px-3 py-1.5 font-bold cursor-pointer disabled:opacity-50"
                >
                  Disable Selected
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

          {viewMode === "list" ? (
            <div tabIndex={0} role="region" aria-label="Products inventory table" className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#F3E5D5] text-[#5C554E] uppercase text-[11px]">
                    <th className="py-2.5 pr-2 w-7">
                      <input
                        type="checkbox"
                        aria-label="Select all visible products"
                        checked={allFilteredSelected}
                        onChange={toggleBulkSelectAll}
                        className="accent-[#C8430A]"
                      />
                    </th>
                    <th className="py-2.5 font-semibold">Item Details</th>
                    <th className="py-2.5 font-semibold">Category</th>
                    <th className="py-2.5 font-semibold">Pricing</th>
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
                    const busyStock = stockBusyId === p.id;
                    return (
                      <tr
                        key={p.id}
                        className={`${editing?.id === p.id && !isNewMode ? "bg-[#FFF7EE]/70" : ""} ${
                          isHidden ? "opacity-75" : ""
                        }`}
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
                            <div className="h-10 w-10 rounded-lg overflow-hidden border border-[#EEDCC9] shrink-0">
                              <ProductMedia product={p} noFallback />
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5">
                                <p className="font-bold text-[#1F1D1B]">{p.name}</p>
                                {p.highlightBadge && (
                                  <span className="rounded-full bg-[#FEECE2] text-[#C8430A] px-2 py-0.5 text-[10px] font-bold">
                                    {p.highlightBadge}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#5C554E]">
                                {p.sku}
                                {p.subCategory ? ` • ${p.subCategory}` : ""}
                              </p>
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
                        <td className="py-3 pr-2">
                          <div className="inline-flex items-center rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] overflow-hidden">
                            <button
                              type="button"
                              disabled={busyStock || p.stock <= 0}
                              aria-label={`Decrease stock for ${p.name}`}
                              onClick={() => void handleInlineStock(p, p.stock - 1)}
                              className="px-2 py-1.5 text-[#5C554E] hover:text-[#1F1D1B] disabled:opacity-40 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <input
                              type="number"
                              min={0}
                              aria-label={`Stock quantity for ${p.name}`}
                              disabled={busyStock}
                              defaultValue={p.stock}
                              key={`${p.id}-${p.stock}`}
                              onBlur={(e) => {
                                const val = Number(e.target.value);
                                if (Number.isInteger(val) && val >= 0 && val !== p.stock) {
                                  void handleInlineStock(p, val);
                                }
                              }}
                              className={`w-12 text-center bg-white py-1 text-xs font-bold focus:outline-none ${
                                p.stock === 0
                                  ? "text-[#DC2626]"
                                  : p.stock <= 12
                                    ? "text-[#B45309]"
                                    : "text-[#15803D]"
                              }`}
                            />
                            <button
                              type="button"
                              disabled={busyStock}
                              aria-label={`Increase stock for ${p.name}`}
                              onClick={() => void handleInlineStock(p, p.stock + 1)}
                              className="px-2 py-1.5 text-[#5C554E] hover:text-[#1F1D1B] disabled:opacity-40 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 pr-2">
                          <select
                            aria-label={`Visibility for ${p.name}`}
                            disabled={togglingId === p.id}
                            value={p.status}
                            onChange={(e) =>
                              void handleChangeVisibility(p, e.target.value as Product["status"])
                            }
                            className={`rounded-full px-2.5 py-1 text-[11px] font-bold cursor-pointer border ${
                              p.status === "Published"
                                ? "bg-[#DCFCE7] text-[#15803D] border-[#BBF7D0]"
                                : p.status === "Internal"
                                  ? "bg-[#FEF3C7] text-[#92400E] border-[#FDE68A]"
                                  : "bg-[#FEE2E2] text-[#991B1B] border-[#FECACA]"
                            }`}
                          >
                            <option value="Published">ACTIVE</option>
                            <option value="Internal">INTERNAL</option>
                            <option value="Draft">DISABLED</option>
                          </select>
                        </td>
                        <td className="py-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => startEditProduct(p)}
                            className="inline-flex items-center gap-1 font-bold text-[#C8430A] hover:underline cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(p)}
                            className="text-[#8C8278] hover:text-[#991B1B] cursor-pointer p-1"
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
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filtered.map((p) => {
                const busyStock = stockBusyId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl border border-[#EEDCC9] bg-[#FFF7EE]/40 p-4 space-y-3 flex flex-col justify-between ${
                      p.status !== "Published" ? "opacity-80" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="h-14 w-14 rounded-xl overflow-hidden border border-[#EEDCC9] shrink-0">
                        <ProductMedia product={p} noFallback />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-extrabold text-sm text-[#1F1D1B] truncate">{p.name}</p>
                        <p className="text-[11px] text-[#5C554E]">
                          {p.sku} • {p.categoryName}
                        </p>
                        <p className="text-xs font-extrabold text-[#C8430A] mt-1">
                          {formatINR(p.price)}{" "}
                          <span className="text-[#8C8278] line-through font-normal">
                            {formatINR(p.mrp)}
                          </span>
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F3E5D5]">
                      <div className="inline-flex items-center rounded-lg border border-[#EEDCC9] bg-white overflow-hidden">
                        <button
                          type="button"
                          disabled={busyStock || p.stock <= 0}
                          onClick={() => void handleInlineStock(p, p.stock - 1)}
                          className="px-2 py-1 text-xs cursor-pointer disabled:opacity-40"
                        >
                          −
                        </button>
                        <span className="px-2 text-xs font-bold">{p.stock}</span>
                        <button
                          type="button"
                          disabled={busyStock}
                          onClick={() => void handleInlineStock(p, p.stock + 1)}
                          className="px-2 py-1 text-xs cursor-pointer disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEditProduct(p)}
                          className="text-xs font-bold text-[#C8430A] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(p)}
                          aria-label={`Delete ${p.name}`}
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

        {/* Product Editor Section */}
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
          <AdminProductForm
            editing={editing}
            setEditing={setEditing}
            isNewMode={isNewMode}
            onOpenQuickCat={() => setCatModalOpen(true)}
            onCancelNew={() => {
              setIsNewMode(false);
              setSelectedId(products[0]?.id ?? "");
              setDraftProduct(null);
            }}
            onSaved={(saved) => {
              setIsNewMode(false);
              setSelectedId(saved.id);
              setDraftProduct(null);
            }}
            formRef={formRef}
          />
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
