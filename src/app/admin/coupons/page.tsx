"use client";

import React, { useState } from "react";
import Link from "next/link";
import * as Switch from "@radix-ui/react-switch";
import { Plus, Trash2, Upload, X, Sparkles, ExternalLink } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import type { CouponRecord } from "@/data/store";
import type { ShowroomConfig } from "@/store/useAppStore";
import { formatINR } from "@/lib/utils";

export default function AdminCouponsPage() {
  const {
    coupons,
    products,
    categories,
    addCoupon,
    updateCoupon,
    toggleCouponStatus,
    deleteCoupon,
    showroom,
    updateShowroom,
    showToast,
  } = useStore();

  // Special Offer Banner state (draft overrides synced showroom until saved)
  const [offerDraft, setOfferDraft] = useState<Partial<ShowroomConfig>>({});
  const offerEnabled = offerDraft.specialOfferEnabled ?? showroom.specialOfferEnabled;
  const offerBadge = offerDraft.specialOfferBadge ?? showroom.specialOfferBadge;
  const offerTitle = offerDraft.specialOfferTitle ?? showroom.specialOfferTitle;
  const offerSubtitle = offerDraft.specialOfferSubtitle ?? showroom.specialOfferSubtitle;
  const offerImageUrl = offerDraft.specialOfferImageUrl ?? showroom.specialOfferImageUrl;
  const offerCtaText = offerDraft.specialOfferCtaText ?? showroom.specialOfferCtaText;
  const offerCtaLink = offerDraft.specialOfferCtaLink ?? showroom.specialOfferCtaLink;

  const [uploadingOfferImg, setUploadingOfferImg] = useState(false);
  const [savingOffer, setSavingOffer] = useState(false);
  const [offerError, setOfferError] = useState<string | null>(null);

  // Coupon state
  const [editingCode, setEditingCode] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "flat">("percent");
  const [value, setValue] = useState(15);
  const [minOrder, setMinOrder] = useState(1000);
  const [couponStatus, setCouponStatus] = useState<CouponRecord["status"]>("Active");
  const [maxUses, setMaxUses] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [couponScope, setCouponScope] = useState<
    "all" | "category" | "products" | "combined"
  >("all");
  const [selectedCats, setSelectedCats] = useState<string[]>([]);
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [productSearch, setProductSearch] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const resetCouponForm = () => {
    setEditingCode(null);
    setCode("");
    setTitle("");
    setDiscountType("percent");
    setValue(15);
    setMinOrder(1000);
    setCouponStatus("Active");
    setMaxUses("");
    setExpiresAt("");
    setCouponScope("all");
    setSelectedCats([]);
    setSelectedProductIds([]);
    setProductSearch("");
    setErrorMsg(null);
  };

  const startEditCoupon = (c: CouponRecord) => {
    setErrorMsg(null);
    setEditingCode(c.code);
    setCode(c.code);
    setTitle(c.title);
    setDiscountType(c.discountType);
    setValue(c.value);
    setMinOrder(c.minOrder);
    setCouponStatus(c.status);
    setMaxUses(c.maxUses ? String(c.maxUses) : "");
    setExpiresAt(c.expiresAt || "");
    const pIds = c.applicableProductIds ?? [];
    const cSlugs = c.applicableCategorySlugs ?? [];
    if (pIds.length > 0 && cSlugs.length > 0) {
      setCouponScope("combined");
      setSelectedProductIds(pIds);
      setSelectedCats(cSlugs);
    } else if (pIds.length > 0) {
      setCouponScope("products");
      setSelectedProductIds(pIds);
      setSelectedCats([]);
    } else if (cSlugs.length > 0) {
      setCouponScope("category");
      setSelectedCats(cSlugs);
      setSelectedProductIds([]);
    } else {
      setCouponScope("all");
      setSelectedCats([]);
      setSelectedProductIds([]);
    }
  };

  const uploadedProductImages = products
    .filter((p) => Boolean(p.imageUrl))
    .map((p) => ({ id: p.id, name: p.name, imageUrl: p.imageUrl as string }));

  const handleOfferImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setOfferError(null);
    setUploadingOfferImg(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setOfferError(data.error || "Failed to upload offer image");
      } else {
        setOfferDraft((d) => ({ ...d, specialOfferImageUrl: String(data.url) }));
        showToast("Offer image uploaded");
      }
    } catch {
      setOfferError("Upload failed");
    } finally {
      setUploadingOfferImg(false);
      e.target.value = "";
    }
  };

  const handleToggleOffer = async (next: boolean) => {
    setOfferError(null);
    if (next && !offerTitle.trim()) {
      setOfferError("Please enter a Special Offer Headline before enabling the banner.");
      return;
    }
    const previousEnabled = offerEnabled;
    setSavingOffer(true);
    setOfferDraft((d) => ({ ...d, specialOfferEnabled: next }));
    const res = await updateShowroom(
      showroom.specialOfferTitle?.trim()
        ? { specialOfferEnabled: next }
        : {
            specialOfferEnabled: next,
            specialOfferImageUrl: offerImageUrl,
            specialOfferBadge: offerBadge,
            specialOfferTitle: offerTitle,
            specialOfferSubtitle: offerSubtitle,
            specialOfferCtaText: offerCtaText,
            specialOfferCtaLink: offerCtaLink,
          }
    );
    setSavingOffer(false);
    if (res.ok) {
      setOfferDraft((d) => {
        const rest = { ...d };
        delete rest.specialOfferEnabled;
        return rest;
      });
    } else {
      setOfferDraft((d) => ({ ...d, specialOfferEnabled: previousEnabled }));
      setOfferError(res.error || "Failed to update offer banner status");
    }
  };

  const handleSaveOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setOfferError(null);
    setSavingOffer(true);
    const res = await updateShowroom({
      specialOfferEnabled: offerEnabled,
      specialOfferBadge: offerBadge,
      specialOfferTitle: offerTitle,
      specialOfferSubtitle: offerSubtitle,
      specialOfferImageUrl: offerImageUrl,
      specialOfferCtaText: offerCtaText,
      specialOfferCtaLink: offerCtaLink,
    });
    setSavingOffer(false);
    if (!res.ok) {
      setOfferError(res.error || "Failed to save special offer");
      return;
    }
    setOfferDraft({});
  };

  const handleCreateOrSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = code.trim().replace(/\s+/g, "").toUpperCase();
    if (!cleanedCode || !title.trim()) {
      setErrorMsg("Coupon code (no spaces) and description are required.");
      return;
    }
    if (couponScope === "category" && selectedCats.length === 0) {
      setErrorMsg("Select at least one category for this coupon.");
      return;
    }
    if (couponScope === "products" && selectedProductIds.length === 0) {
      setErrorMsg("Select at least one product for this coupon.");
      return;
    }
    if (
      couponScope === "combined" &&
      selectedCats.length === 0 &&
      selectedProductIds.length === 0
    ) {
      setErrorMsg("Select at least one category or product for this coupon.");
      return;
    }
    const parsedMaxUses = maxUses.trim() ? Number(maxUses) : null;
    if (parsedMaxUses !== null && (!Number.isInteger(parsedMaxUses) || parsedMaxUses < 1)) {
      setErrorMsg("Max redemptions must be a whole number >= 1.");
      return;
    }

    setErrorMsg(null);
    setSaving(true);
    const payload: CouponRecord = {
      code: editingCode ?? cleanedCode,
      title: title.trim(),
      discountType,
      value,
      minOrder,
      status: couponStatus,
      uses: editingCode ? coupons.find((c) => c.code === editingCode)?.uses ?? 0 : 0,
      maxUses: parsedMaxUses,
      expiresAt: expiresAt.trim() || null,
      applicableCategorySlugs:
        couponScope === "category" || couponScope === "combined" ? selectedCats : [],
      applicableProductIds:
        couponScope === "products" || couponScope === "combined"
          ? selectedProductIds
          : [],
    };
    const res = editingCode ? await updateCoupon(payload) : await addCoupon(payload);
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Could not save coupon");
      return;
    }
    resetCouponForm();
  };

  return (
    <AdminShell>
      <div className="space-y-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
            Coupons &amp; Homepage Special Offer
          </h1>
          <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
            Configure the homepage special offer banner image &amp; visibility toggle, and manage
            promotional coupon codes.
          </p>
        </div>

        {/* Homepage Special Offer Banner Card */}
        <form
          id="special-offer"
          onSubmit={handleSaveOffer}
          className="bg-white rounded-3xl border border-[#EEDCC9] p-6 sm:p-8 space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#F3E5D5]">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C8430A]" />
                <h2 className="font-extrabold text-lg text-[#1F1D1B]">
                  Homepage Special Offer Banner
                </h2>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    offerEnabled
                      ? "bg-[#DCFCE7] text-[#15803D]"
                      : "bg-[#F3E5D5] text-[#5C554E]"
                  }`}
                >
                  {offerEnabled ? "Visible on Homepage" : "Hidden"}
                </span>
              </div>
              <p className="text-xs text-[#5C554E]">
                Upload or select your offer banner image and enable the toggle to display it on the
                public homepage.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <label htmlFor="special-offer-toggle" className="text-xs font-bold text-[#1F1D1B]">
                Show Offer on Home Page
              </label>
              <Switch.Root
                id="special-offer-toggle"
                disabled={savingOffer || uploadingOfferImg}
                checked={offerEnabled}
                onCheckedChange={(checked) => void handleToggleOffer(checked)}
                className="w-12 h-7 rounded-full bg-[#E5D5C5] data-[state=checked]:bg-[#15803D] relative transition-colors cursor-pointer shrink-0 disabled:opacity-50"
              >
                <Switch.Thumb className="block w-5 h-5 bg-white rounded-full shadow-xs transition-transform translate-x-1 data-[state=checked]:translate-x-6" />
              </Switch.Root>
            </div>
          </div>

          {offerError && (
            <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2 text-xs font-bold">
              {offerError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Offer Image Upload Slot */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#1F1D1B]">Special Offer Image</span>
                {uploadingOfferImg && (
                  <span className="text-[11px] font-bold text-[#C8430A]">Uploading...</span>
                )}
              </div>

              {offerImageUrl ? (
                <div className="relative aspect-[16/10] rounded-2xl overflow-hidden border-2 border-[#C8430A] bg-[#FFF7EE]">
                  <img
                    src={offerImageUrl}
                    alt={offerTitle || "Special offer banner"}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    aria-label="Remove special offer image"
                    onClick={() => setOfferDraft((d) => ({ ...d, specialOfferImageUrl: "" }))}
                    className="absolute top-2 right-2 h-7 w-7 rounded-full bg-white/95 border border-[#EEDCC9] flex items-center justify-center text-[#991B1B] shadow-xs cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label
                  htmlFor="offer-image-upload"
                  className="aspect-[16/10] rounded-2xl border-2 border-dashed border-[#C8430A]/50 bg-[#FFF7EE] hover:bg-[#FEECE2]/50 flex flex-col items-center justify-center gap-2 p-6 text-center cursor-pointer transition-colors"
                >
                  <Upload className="w-6 h-6 text-[#C8430A]" />
                  <span className="text-xs font-bold text-[#1F1D1B]">
                    Select / Upload Offer Image
                  </span>
                  <span className="text-[11px] text-[#5C554E]">
                    PNG, JPG, or WebP (Recommended 1200×750)
                  </span>
                  <input
                    id="offer-image-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={handleOfferImageUpload}
                    className="sr-only"
                  />
                </label>
              )}

              <div>
                <label htmlFor="offer-img-url" className="block text-xs font-bold mb-1">
                  Offer Image URL
                </label>
                <input
                  id="offer-img-url"
                  value={offerImageUrl}
                  onChange={(e) => setOfferDraft((d) => ({ ...d, specialOfferImageUrl: e.target.value }))}
                  placeholder="/api/uploads/... or https://..."
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                />
              </div>

              {uploadedProductImages.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold text-[#5C554E]">
                    Or select from uploaded product images:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {uploadedProductImages.slice(0, 6).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() =>
                          setOfferDraft((d) => ({ ...d, specialOfferImageUrl: item.imageUrl }))
                        }
                        title={item.name}
                        className={`h-11 w-11 rounded-lg overflow-hidden border-2 cursor-pointer ${
                          offerImageUrl === item.imageUrl
                            ? "border-[#C8430A]"
                            : "border-[#EEDCC9] hover:border-[#C8430A]"
                        }`}
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Offer Copy & CTA */}
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="offer-badge" className="block text-xs font-bold mb-1">
                    Offer Badge
                  </label>
                  <input
                    id="offer-badge"
                    value={offerBadge}
                    onChange={(e) => setOfferDraft((d) => ({ ...d, specialOfferBadge: e.target.value }))}
                    placeholder="Limited Festive Offer"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="offer-title" className="block text-xs font-bold mb-1">
                    Offer Headline
                  </label>
                  <input
                    id="offer-title"
                    required
                    value={offerTitle}
                    onChange={(e) => setOfferDraft((d) => ({ ...d, specialOfferTitle: e.target.value }))}
                    placeholder="Diwali Mega Combo Offer"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="offer-sub" className="block text-xs font-bold mb-1">
                  Offer Description
                </label>
                <textarea
                  id="offer-sub"
                  rows={2}
                  value={offerSubtitle}
                  onChange={(e) => setOfferDraft((d) => ({ ...d, specialOfferSubtitle: e.target.value }))}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="offer-cta-text" className="block text-xs font-bold mb-1">
                    Button Text
                  </label>
                  <input
                    id="offer-cta-text"
                    value={offerCtaText}
                    onChange={(e) => setOfferDraft((d) => ({ ...d, specialOfferCtaText: e.target.value }))}
                    placeholder="Shop Offer Now"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="offer-cta-link" className="block text-xs font-bold mb-1">
                    Button Target Route
                  </label>
                  <input
                    id="offer-cta-link"
                    value={offerCtaLink}
                    onChange={(e) => setOfferDraft((d) => ({ ...d, specialOfferCtaLink: e.target.value }))}
                    placeholder="/shop"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={savingOffer}
                  className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 cursor-pointer"
                >
                  {savingOffer ? "Saving Special Offer..." : "Save Special Offer"}
                </button>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-white hover:border-[#C8430A] px-4 py-2.5 text-xs font-bold text-[#1F1D1B]"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#C8430A]" /> Preview on Homepage
                </Link>
              </div>
            </div>
          </div>
        </form>

        {/* Promotional Coupons Section */}
        <div id="coupons-section" className="space-y-4">
          <h2 className="text-xl font-extrabold text-[#1F1D1B]">
            Promotional &amp; Product Coupon Codes ({coupons.length})
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {coupons.map((c) => {
              const prodCount = c.applicableProductIds?.length ?? 0;
              const catCount = c.applicableCategorySlugs?.length ?? 0;
              const catNames = (c.applicableCategorySlugs ?? []).map(
                (slug) => categories.find((cat) => cat.slug === slug)?.name ?? slug
              );
              const scopeLabel =
                prodCount > 0
                  ? `${prodCount} Selected Product(s)`
                  : catCount > 0
                    ? `Categories: ${catNames.join(", ")}`
                    : "All Products";
              return (
                <div
                  key={c.code}
                  className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-lg bg-[#FEECE2] text-[#C8430A] px-3 py-1 text-xs font-extrabold tracking-wider">
                        {c.code}
                      </span>
                      <span className="rounded-md bg-[#DCFCE7] text-[#15803D] px-2 py-0.5 text-[11px] font-bold">
                        {c.discountType === "percent" ? `${c.value}% OFF` : `${formatINR(c.value)} OFF`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyCode === c.code}
                        onClick={async () => {
                          setBusyCode(c.code);
                          await toggleCouponStatus(c.code);
                          setBusyCode(null);
                        }}
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                          c.status === "Active"
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : c.status === "Scheduled"
                              ? "bg-[#FEF3C7] text-[#92400E]"
                              : "bg-[#FEE2E2] text-[#991B1B]"
                        }`}
                      >
                        {c.status}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditCoupon(c)}
                        className="text-[11px] font-bold text-[#C8430A] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busyCode === c.code}
                        aria-label={`Delete coupon ${c.code}`}
                        onClick={async () => {
                          if (!window.confirm(`Delete coupon "${c.code}" permanently?`)) return;
                          setBusyCode(c.code);
                          await deleteCoupon(c.code);
                          if (editingCode === c.code) resetCouponForm();
                          setBusyCode(null);
                        }}
                        className="text-[#8C8278] hover:text-[#991B1B] cursor-pointer disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <h3 className="font-bold text-sm text-[#1F1D1B]">{c.title}</h3>
                  <p className="text-[11px] font-semibold text-[#C8430A]">
                    Applies to: {scopeLabel}
                  </p>
                  <p className="text-xs text-[#5C554E]">
                    Min Order: <strong>{formatINR(c.minOrder)}</strong> • {c.uses}
                    {c.maxUses ? ` / ${c.maxUses}` : ""} redemptions
                    {c.expiresAt ? ` • Expires ${c.expiresAt}` : ""}
                  </p>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={handleCreateOrSaveCoupon}
            className="bg-white rounded-2xl border border-[#EEDCC9] p-6 max-w-3xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-extrabold text-base text-[#1F1D1B]">
                {editingCode ? `Edit Coupon: ${editingCode}` : "Create New Coupon Code"}
              </h3>
              {editingCode && (
                <button
                  type="button"
                  onClick={resetCouponForm}
                  className="text-xs font-bold text-[#5C554E] hover:underline cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>
            {errorMsg && (
              <div role="alert" className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2 text-xs font-bold">
                {errorMsg}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cp-code" className="block text-xs font-bold mb-1">
                  Coupon Code
                </label>
                <input
                  id="cp-code"
                  required
                  readOnly={Boolean(editingCode)}
                  aria-readonly={Boolean(editingCode)}
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g., SIVAKASI15"
                  className={`w-full rounded-xl border border-[#EEDCC9] px-3 py-2 text-xs uppercase font-bold ${
                    editingCode ? "bg-[#FFF7EE]/60 text-[#5C554E] cursor-not-allowed" : "bg-[#FFF7EE]"
                  }`}
                />
              </div>
              <div>
                <label htmlFor="cp-title" className="block text-xs font-bold mb-1">
                  Description
                </label>
                <input
                  id="cp-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="15% Off on Orders above ₹2,000"
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label htmlFor="cp-type" className="block text-xs font-bold mb-1">
                  Discount Type
                </label>
                <select
                  id="cp-type"
                  value={discountType}
                  onChange={(e) => {
                    const nextType = e.target.value as "percent" | "flat";
                    setDiscountType(nextType);
                    if (nextType === "percent" && value > 100) {
                      setValue(100);
                    }
                  }}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="flat">Flat INR (₹)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="cp-val" className="block text-xs font-bold mb-1">
                    Value
                  </label>
                    <input
                    id="cp-val"
                    type="number"
                    min={1}
                    max={discountType === "percent" ? 100 : undefined}
                    value={value}
                    onChange={(e) => setValue(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="cp-min" className="block text-xs font-bold mb-1">
                    Min Order (₹)
                  </label>
                  <input
                    id="cp-min"
                    type="number"
                    min={0}
                    value={minOrder}
                    onChange={(e) => setMinOrder(Number(e.target.value))}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="cp-status" className="block text-xs font-bold mb-1">
                  Status
                </label>
                <select
                  id="cp-status"
                  value={couponStatus}
                  onChange={(e) => setCouponStatus(e.target.value as CouponRecord["status"])}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                >
                  <option value="Active">Active</option>
                  <option value="Scheduled">Scheduled</option>
                  <option value="Expired">Expired</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="cp-max-uses" className="block text-xs font-bold mb-1">
                    Max Uses (Optional)
                  </label>
                  <input
                    id="cp-max-uses"
                    type="number"
                    min={1}
                    value={maxUses}
                    onChange={(e) => setMaxUses(e.target.value)}
                    placeholder="Unlimited"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="cp-expires" className="block text-xs font-bold mb-1">
                    Expiry Date (Optional)
                  </label>
                  <input
                    id="cp-expires"
                    type="date"
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Coupon Scope (Storewide vs Category vs Specific Products) */}
            <div className="rounded-2xl bg-[#FFF7EE] border border-[#EEDCC9] p-4 space-y-3">
              <div>
                <p className="text-xs font-extrabold text-[#1F1D1B]">Coupon Discount Target</p>
                <p className="text-[11px] text-[#5C554E]">
                  Apply this coupon to the entire cart, specific categories, or specific products.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "all", label: "All Products (Storewide)" },
                  { id: "category", label: "Specific Category" },
                  { id: "products", label: "Specific Products" },
                  { id: "combined", label: "Categories & Products" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setCouponScope(
                        opt.id as "all" | "category" | "products" | "combined"
                      )
                    }
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold border cursor-pointer ${
                      couponScope === opt.id
                        ? "border-[#C8430A] bg-[#FEECE2] text-[#C8430A]"
                        : "border-[#EEDCC9] bg-white text-[#5C554E]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {(couponScope === "category" || couponScope === "combined") && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {categories.map((cat) => {
                    const checked = selectedCats.includes(cat.slug);
                    return (
                      <label
                        key={cat.slug}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          checked
                            ? "border-[#C8430A] bg-white text-[#C8430A]"
                            : "border-[#EEDCC9] bg-white text-[#5C554E]"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedCats((prev) =>
                              e.target.checked
                                ? [...prev, cat.slug]
                                : prev.filter((s) => s !== cat.slug)
                            )
                          }
                          className="accent-[#C8430A]"
                        />
                        <span>{cat.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {(couponScope === "products" || couponScope === "combined") && (
                <div className="space-y-2 pt-1">
                  <input
                    aria-label="Filter products by name or SKU"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="Filter products by name or SKU..."
                    className="w-full rounded-xl border border-[#EEDCC9] bg-white px-3 py-1.5 text-xs"
                  />
                  <div className="max-h-44 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 pr-1">
                    {products
                      .filter((p) => {
                        const q = productSearch.trim().toLowerCase();
                        return (
                          !q ||
                          p.name.toLowerCase().includes(q) ||
                          p.sku.toLowerCase().includes(q)
                        );
                      })
                      .map((prod) => {
                        const checked = selectedProductIds.includes(prod.id);
                        return (
                          <label
                            key={prod.id}
                            className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs cursor-pointer ${
                              checked
                                ? "border-[#C8430A] bg-white font-semibold text-[#1F1D1B]"
                                : "border-[#EEDCC9] bg-white text-[#5C554E]"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setSelectedProductIds((prev) =>
                                  e.target.checked
                                    ? [...prev, prod.id]
                                    : prev.filter((id) => id !== prod.id)
                                )
                              }
                              className="accent-[#C8430A]"
                            />
                            <span className="truncate">
                              {prod.name} ({formatINR(prod.price)}){prod.status === "Draft" ? " [Hidden]" : ""}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {saving
                ? "Saving..."
                : editingCode
                  ? "Save Coupon Changes"
                  : couponStatus === "Active"
                    ? "Publish Active Coupon"
                    : `Create ${couponStatus} Coupon`}
            </button>
          </form>
        </div>
      </div>
    </AdminShell>
  );
}
