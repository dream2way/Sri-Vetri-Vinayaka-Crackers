"use client";

import React, { useState } from "react";
import * as Switch from "@radix-ui/react-switch";
import { Plus, Trash2, Upload, X, Sparkles } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import type { ShowroomConfig } from "@/store/useAppStore";
import { formatINR } from "@/lib/utils";

export default function AdminCouponsPage() {
  const {
    coupons,
    addCoupon,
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
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [discountType, setDiscountType] = useState<"percent" | "flat">("percent");
  const [value, setValue] = useState(15);
  const [minOrder, setMinOrder] = useState(2000);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
    setOfferDraft((d) => ({ ...d, specialOfferEnabled: next }));
    const res = await updateShowroom({
      specialOfferEnabled: next,
      specialOfferImageUrl: offerImageUrl,
      specialOfferBadge: offerBadge,
      specialOfferTitle: offerTitle,
      specialOfferSubtitle: offerSubtitle,
      specialOfferCtaText: offerCtaText,
      specialOfferCtaLink: offerCtaLink,
    });
    if (res.ok) setOfferDraft({});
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !title.trim()) return;
    setErrorMsg(null);
    setSaving(true);
    const res = await addCoupon({
      code: code.trim().toUpperCase(),
      title: title.trim(),
      discountType,
      value,
      minOrder,
      status: "Active",
      uses: 0,
    });
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Could not create coupon");
      return;
    }
    setCode("");
    setTitle("");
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
                checked={offerEnabled}
                onCheckedChange={(checked) => void handleToggleOffer(checked)}
                className="w-12 h-7 rounded-full bg-[#E5D5C5] data-[state=checked]:bg-[#15803D] relative transition-colors cursor-pointer shrink-0"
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
                    accept="image/*"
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

              <button
                type="submit"
                disabled={savingOffer}
                className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 cursor-pointer"
              >
                {savingOffer ? "Saving Special Offer..." : "Save Special Offer"}
              </button>
            </div>
          </div>
        </form>

        {/* Promotional Coupons Section */}
        <div className="space-y-4">
          <h2 className="text-xl font-extrabold text-[#1F1D1B]">
            Promotional Coupon Codes ({coupons.length})
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {coupons.map((c) => (
              <div
                key={c.code}
                className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-lg bg-[#FEECE2] text-[#C8430A] px-3 py-1 text-xs font-extrabold tracking-wider">
                    {c.code}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleCouponStatus(c.code)}
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold cursor-pointer ${
                        c.status === "Active"
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : "bg-[#FEE2E2] text-[#991B1B]"
                      }`}
                    >
                      {c.status}
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete coupon ${c.code}`}
                      onClick={() => void deleteCoupon(c.code)}
                      className="text-[#8C8278] hover:text-[#991B1B] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <h3 className="font-bold text-sm text-[#1F1D1B]">{c.title}</h3>
                <p className="text-xs text-[#5C554E]">
                  Min Order: <strong>{formatINR(c.minOrder)}</strong> • {c.uses} redemptions
                </p>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl border border-[#EEDCC9] p-6 max-w-2xl space-y-4"
          >
            <h3 className="font-extrabold text-base text-[#1F1D1B]">Create New Coupon Code</h3>
            {errorMsg && (
              <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2 text-xs font-bold">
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
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="e.g., SIVAKASI15"
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs uppercase font-bold"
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
                  onChange={(e) => setDiscountType(e.target.value as "percent" | "flat")}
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
            </div>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> {saving ? "Publishing..." : "Publish Active Coupon"}
            </button>
          </form>
        </div>
      </div>
    </AdminShell>
  );
}
