"use client";

import React, { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import * as Switch from "@radix-ui/react-switch";
import { ArrowDown, ArrowUp, Edit3, Images, Plus, Trash2, Upload, X } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import type { StoreSliderBanner } from "@/data/store";

export default function AdminSlidersPage() {
  const { showroom, updateShowroom, showToast } = useStore();
  const sliders = [...(showroom.sliders ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftNewId, setDraftNewId] = useState("slide-1");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [badge, setBadge] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [ctaText, setCtaText] = useState("Shop Now");
  const [ctaLink, setCtaLink] = useState("/shop");
  const [active, setActive] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const openAddModal = () => {
    setEditingId(null);
    setDraftNewId(
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `slide-${crypto.randomUUID().slice(0, 8)}`
        : `slide-${sliders.length + 1}`
    );
    setTitle("");
    setSubtitle("");
    setBadge("Festive Offer");
    setImageUrl("");
    setCtaText("Shop Now");
    setCtaLink("/shop");
    setActive(true);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (slide: StoreSliderBanner) => {
    setEditingId(slide.id);
    setTitle(slide.title);
    setSubtitle(slide.subtitle);
    setBadge(slide.badge);
    setImageUrl(slide.imageUrl);
    setCtaText(slide.ctaText || "Shop Now");
    setCtaLink(slide.ctaLink || "/shop");
    setActive(slide.active !== false);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        setErrorMsg(data.error || "Image upload failed.");
      } else {
        setImageUrl(String(data.url));
        showToast("Banner image uploaded");
      }
    } catch {
      setErrorMsg("Network error while uploading image.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const persistSliders = async (next: StoreSliderBanner[], successMsg?: string) => {
    setSaving(true);
    const normalized = next.map((s, idx) => ({ ...s, sortOrder: idx }));
    const res = await updateShowroom({ sliders: normalized });
    setSaving(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Failed to save storefront banners.");
      return false;
    }
    if (successMsg) showToast(successMsg);
    return true;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !imageUrl.trim()) {
      setErrorMsg("Enter a banner title or upload a banner image.");
      return;
    }
    setErrorMsg(null);
    const nextItem: StoreSliderBanner = {
      id: editingId || draftNewId,
      title: title.trim() || "Untitled Banner",
      subtitle: subtitle.trim(),
      badge: badge.trim(),
      imageUrl: imageUrl.trim(),
      ctaText: ctaText.trim() || "Shop Now",
      ctaLink: ctaLink.trim() || "/shop",
      active,
      sortOrder: editingId
        ? sliders.find((s) => s.id === editingId)?.sortOrder ?? sliders.length
        : sliders.length,
    };
    const nextList = editingId
      ? sliders.map((s) => (s.id === editingId ? nextItem : s))
      : [...sliders, nextItem];
    const ok = await persistSliders(
      nextList,
      editingId ? "Updated banner slide" : "Added banner slide"
    );
    if (ok) setModalOpen(false);
  };

  const moveSlide = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sliders.length) return;
    const copy = [...sliders];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    await persistSliders(copy, "Updated slide order");
  };

  const toggleSlideActive = async (id: string, nextActive: boolean) => {
    const next = sliders.map((s) => (s.id === id ? { ...s, active: nextActive } : s));
    await persistSliders(next, nextActive ? "Banner activated" : "Banner paused");
  };

  const deleteSlide = async (slide: StoreSliderBanner) => {
    if (!window.confirm(`Delete banner "${slide.title}"?`)) return;
    const next = sliders.filter((s) => s.id !== slide.id);
    await persistSliders(next, "Banner deleted");
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              Slider Management ({sliders.length})
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
              Manage rotating storefront hero &amp; festive offer banners shown on the homepage.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F1D1B] hover:bg-[#C8430A] text-white px-4 py-2.5 text-xs font-bold cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Banner
          </button>
        </div>

        {sliders.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#EEDCC9] p-10 text-center space-y-3">
            <div className="h-12 w-12 rounded-2xl bg-[#FFF7EE] border border-[#EEDCC9] text-[#C8430A] mx-auto flex items-center justify-center">
              <Images className="w-6 h-6" />
            </div>
            <p className="font-extrabold text-base text-[#1F1D1B]">No Store Sliders Configured</p>
            <p className="text-xs text-[#5C554E] max-w-md mx-auto">
              Add one or more promotional slider banners (e.g., Diwali Special Offer, Corporate Bulk
              Deals) to display an interactive carousel on the homepage.
            </p>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] text-white px-5 py-2.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add First Banner
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sliders.map((slide, idx) => (
              <div
                key={slide.id}
                className={`bg-white rounded-2xl border overflow-hidden flex flex-col justify-between transition-all ${
                  slide.active !== false ? "border-[#EEDCC9]" : "border-[#EEDCC9] opacity-70"
                }`}
              >
                <div>
                  <div className="aspect-[16/9] bg-[#FDF4EA] relative overflow-hidden border-b border-[#F3E5D5]">
                    {slide.imageUrl ? (
                      <img
                        src={slide.imageUrl}
                        alt={slide.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#C8430A] to-[#9A3412] text-white p-5 flex flex-col justify-center">
                        {slide.badge && (
                          <span className="text-[10px] font-bold uppercase tracking-wider text-[#FEF3C7]">
                            {slide.badge}
                          </span>
                        )}
                        <p className="font-extrabold text-lg leading-tight mt-1">{slide.title}</p>
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-extrabold text-[#1F1D1B]">
                      Slide #{idx + 1}
                    </span>
                  </div>

                  <div className="p-4 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-extrabold text-sm text-[#1F1D1B]">{slide.title}</h2>
                      <Switch.Root
                        checked={slide.active !== false}
                        disabled={saving}
                        onCheckedChange={(v) => void toggleSlideActive(slide.id, v)}
                        aria-label={`Toggle banner ${slide.title}`}
                        className="w-8 h-4.5 rounded-full bg-[#EEDCC9] data-[state=checked]:bg-[#15803D] relative shrink-0 cursor-pointer"
                      >
                        <Switch.Thumb className="block w-3.5 h-3.5 bg-white rounded-full shadow-xs transition-transform translate-x-0.5 data-[state=checked]:translate-x-4" />
                      </Switch.Root>
                    </div>
                    <p className="text-xs text-[#5C554E] line-clamp-2">
                      {slide.subtitle || "No description text provided."}
                    </p>
                    <p className="text-[11px] text-[#8C8278]">
                      CTA: <strong className="text-[#1F1D1B]">{slide.ctaText}</strong> → {slide.ctaLink}
                    </p>
                  </div>
                </div>

                <div className="px-4 py-3 border-t border-[#F3E5D5] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0 || saving}
                      onClick={() => void moveSlide(idx, -1)}
                      aria-label={`Move ${slide.title} up`}
                      className="h-7 w-7 rounded-lg border border-[#EEDCC9] flex items-center justify-center text-[#5C554E] hover:text-[#1F1D1B] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sliders.length - 1 || saving}
                      onClick={() => void moveSlide(idx, 1)}
                      aria-label={`Move ${slide.title} down`}
                      className="h-7 w-7 rounded-lg border border-[#EEDCC9] flex items-center justify-center text-[#5C554E] hover:text-[#1F1D1B] disabled:opacity-40 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(slide)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#C8430A] hover:underline cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteSlide(slide)}
                      aria-label={`Delete ${slide.title}`}
                      className="text-[#8C8278] hover:text-[#991B1B] cursor-pointer p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Dialog.Root open={modalOpen} onOpenChange={setModalOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[92vw] max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-[#EEDCC9] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <Dialog.Title className="font-extrabold text-base text-[#1F1D1B]">
                {editingId ? "Edit Storefront Banner" : "Add Storefront Banner"}
              </Dialog.Title>
              <Dialog.Close className="h-8 w-8 rounded-full border border-[#EEDCC9] flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </Dialog.Close>
            </div>

            {errorMsg && (
              <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2 text-xs font-bold">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold mb-1">Banner Image</label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8430A] bg-[#FFF7EE] text-[#C8430A] px-3.5 py-2 text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? "Uploading..." : "Upload Banner"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleImageUpload}
                      className="sr-only"
                    />
                  </label>
                  <input
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="/api/uploads/... or https://..."
                    className="flex-1 min-w-[180px] rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
                {imageUrl && (
                  <div className="mt-2 aspect-[16/9] max-h-36 rounded-xl overflow-hidden border border-[#EEDCC9]">
                    <img src={imageUrl} alt="Banner preview" className="w-full h-full object-cover" />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sl-title" className="block text-xs font-bold mb-1">
                    Banner Title
                  </label>
                  <input
                    id="sl-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Diwali Special Offers Up to 40% Off"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="sl-badge" className="block text-xs font-bold mb-1">
                    Pill Badge
                  </label>
                  <input
                    id="sl-badge"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="Limited Offer"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sl-sub" className="block text-xs font-bold mb-1">
                  Subtitle / Description
                </label>
                <textarea
                  id="sl-sub"
                  rows={2}
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Optional short promotional description..."
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sl-cta-text" className="block text-xs font-bold mb-1">
                    CTA Button Label
                  </label>
                  <input
                    id="sl-cta-text"
                    value={ctaText}
                    onChange={(e) => setCtaText(e.target.value)}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="sl-cta-link" className="block text-xs font-bold mb-1">
                    CTA Link
                  </label>
                  <input
                    id="sl-cta-link"
                    value={ctaLink}
                    onChange={(e) => setCtaLink(e.target.value)}
                    placeholder="/shop"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(e) => setActive(e.target.checked)}
                  className="accent-[#15803D]"
                />
                <span>Banner Active on Storefront</span>
              </label>

              <button
                type="submit"
                disabled={saving || uploading}
                className="w-full rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs py-3 cursor-pointer"
              >
                {saving ? "Saving Banner..." : editingId ? "Update Banner" : "Publish Banner"}
              </button>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </AdminShell>
  );
}
