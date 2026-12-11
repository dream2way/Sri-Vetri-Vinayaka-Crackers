"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Info,
  Trash2,
  MessageCircle,
  Send,
  ChevronRight,
  CheckCircle2,
  BookmarkPlus,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { ProductMedia } from "@/components/FestiveArtwork";
import { formatWhatsappNumber } from "@/lib/utils";

function generateEnquiryId(): string {
  return `SVV-ENQ-${Math.floor(2050 + Math.random() * 900)}`;
}

export default function BulkEnquiryPage() {
  const {
    products,
    enquiryIds,
    removeFromEnquiry,
    clearEnquiry,
    addEnquiry,
    savedLists,
    saveCurrentEnquiryAsList,
    loadSavedListToEnquiry,
    removeSavedList,
    showToast,
    showroom,
    customerProfile,
    customerLoggedIn,
    trackWhatsappClick,
  } = useStore();

  const selectedProducts = products.filter(
    (p) => p.status === "Published" && enquiryIds.includes(p.id)
  );

  const [contactDraft, setContactDraft] = useState<{
    fullName?: string;
    phone?: string;
    city?: string;
  }>({});
  const fullName = contactDraft.fullName ?? customerProfile.name;
  const phone = contactDraft.phone ?? customerProfile.phone;
  const city = contactDraft.city ?? customerProfile.city;
  const [notes, setNotes] = useState("");
  const [consent, setConsent] = useState(true);
  const [listName, setListName] = useState("");
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const itemsText =
    selectedProducts.length > 0
      ? selectedProducts
          .map((p, idx) => `${idx + 1}. ${p.name} (SKU: ${p.sku})`)
          .join("\n")
      : "No items selected yet.";

  const liveMessage = `Hello ${showroom.brandName},
I would like bulk pricing & product information about the following items:

${itemsText}

Name: ${fullName || "[Your Name]"}
Phone: ${phone || "[Mobile]"}
City: ${city || "[City]"}
${notes ? `Notes: ${notes}` : ""}
(Wholesale / Bulk Enquiry)`;

  const waNumber = formatWhatsappNumber(showroom.whatsappNumber, "919876543210");
  const waHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(liveMessage)}`;

  const handleSubmitEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consent || selectedProducts.length === 0 || !phone.trim() || submitting) return;
    setSubmitting(true);
    try {
      const tempId = generateEnquiryId();
      const res = await addEnquiry({
        id: tempId,
        date: new Date().toLocaleDateString("en-GB", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }),
        customerName: fullName.trim() || "Guest Customer",
        phone: phone.trim(),
        city: city || "Sivakasi",
        channel: "Web Form",
        status: "New",
        itemsSummary: `${selectedProducts.length} Items (${selectedProducts
          .map((p) => p.categoryName)
          .slice(0, 2)
          .join(", ")})`,
        itemNames: selectedProducts.map((p) => p.name),
        notes: notes || "Bulk enquiry submitted from website.",
      });
      if (!res.ok) return;
      const finalId = res.enquiry?.id ?? tempId;
      setSubmittedId(finalId);
      showToast(`Enquiry ${finalId} submitted to showroom!`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-[#5C554E]">
        <Link href="/" className="hover:text-[#C8430A]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-semibold text-[#1F1D1B]">Bulk &amp; Wholesale Enquiry List</span>
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
            Product Information &amp; Bulk Enquiry List
          </h1>
          <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
            Review your selected fireworks items, save lists for later, or send a bulk quote
            request to our Sivakasi showroom.
          </p>
        </div>
        <Link
          href="/shop"
          className="rounded-xl border border-[#EEDCC9] bg-white px-4 py-2 text-xs font-bold text-[#1F1D1B] hover:border-[#C8430A]"
        >
          ← Browse Shop
        </Link>
      </div>

      <div className="rounded-2xl bg-[#FEF3C7]/75 border border-[#FDE68A] px-4 py-3 flex items-center gap-3 text-xs text-[#92400E] font-medium">
        <Info className="w-4 h-4 shrink-0" />
        <span>
          This submits a bulk/wholesale quote enquiry directly to our Sivakasi desk. For instant
          retail purchases with GST invoice, use the{" "}
          <Link href="/cart" className="underline font-bold">
            Shopping Cart
          </Link>
          .
        </span>
      </div>

      {submittedId && (
        <div className="rounded-2xl bg-[#DCFCE7] border border-[#BBF7D0] p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-6 h-6 text-[#15803D]" />
            <div>
              <p className="text-sm font-extrabold text-[#15803D]">
                Enquiry Submitted — Reference {submittedId}
              </p>
              <p className="text-xs text-[#166534]">
                Our showroom team typically responds within 2–4 business hours on WhatsApp or call.
              </p>
            </div>
          </div>
          <Link
            href="/account"
            className="rounded-xl bg-[#15803D] text-white px-4 py-2 text-xs font-bold"
          >
            Track in Customer Portal
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white rounded-3xl border border-[#EEDCC9] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-extrabold text-base text-[#1F1D1B]">
                Selected Products ({selectedProducts.length})
              </h2>
              {selectedProducts.length > 0 && (
                <button
                  type="button"
                  onClick={clearEnquiry}
                  className="text-xs font-bold text-[#C8430A] hover:underline cursor-pointer"
                >
                  Clear All
                </button>
              )}
            </div>

            {selectedProducts.length === 0 ? (
              <div className="rounded-2xl bg-[#FFF7EE] border border-[#F3E5D5] p-8 text-center">
                <p className="text-sm font-bold text-[#1F1D1B]">Your enquiry list is empty</p>
                <p className="text-xs text-[#5C554E] mt-1">
                  Click &ldquo;+ Enquiry&rdquo; on any product card to add items here.
                </p>
                <Link
                  href="/shop"
                  className="mt-4 inline-block rounded-xl bg-[#C8430A] text-white text-xs font-bold px-4 py-2.5"
                >
                  Explore Products
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedProducts.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-[#F3E5D5] bg-[#FFF7EE]/55 p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-14 w-14 rounded-xl overflow-hidden border border-[#EEDCC9] shrink-0">
                        <ProductMedia product={p} />
                      </div>
                      <div className="min-w-0">
                        <span className="inline-block rounded-full bg-[#FEF3C7] text-[#92400E] px-2 py-0.5 text-[10px] font-bold">
                          {p.categoryName}
                        </span>
                        <p className="font-bold text-sm text-[#1F1D1B] truncate mt-0.5">{p.name}</p>
                        <p className="text-[11px] text-[#5C554E] truncate">
                          SKU: {p.sku} • {p.manufacturer}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Link
                        href={`/products/${p.slug}`}
                        className="text-xs font-bold text-[#C8430A] hover:underline"
                      >
                        Details
                      </Link>
                      <button
                        type="button"
                        aria-label={`Remove ${p.name} from enquiry`}
                        onClick={() => removeFromEnquiry(p.id)}
                        className="h-8 w-8 rounded-lg border border-[#EEDCC9] bg-white flex items-center justify-center text-[#5C554E] hover:text-[#991B1B]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {selectedProducts.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#EEDCC9] p-4 flex flex-wrap items-center gap-2.5">
              <input
                aria-label="Saved list name"
                value={listName}
                onChange={(e) => setListName(e.target.value)}
                placeholder="Save this selection as e.g. Apartment Diwali 2026"
                className="flex-1 min-w-[200px] rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  saveCurrentEnquiryAsList(listName || "Saved Festive List");
                  setListName("");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C8430A] text-[#C8430A] hover:bg-[#FEECE2] px-4 py-2 text-xs font-bold cursor-pointer"
              >
                <BookmarkPlus className="w-4 h-4" />{" "}
                {customerLoggedIn ? "Save List to Account" : "Save List Locally"}
              </button>
            </div>
          )}

          {savedLists.length > 0 && (
            <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-3">
              <h2 className="font-extrabold text-sm text-[#1F1D1B]">
                {customerLoggedIn ? "Saved Account Lists" : "Saved Lists on This Device"} (
                {savedLists.length})
              </h2>
              <div className="space-y-2">
                {savedLists.map((list) => (
                  <div
                    key={list.id}
                    className="rounded-xl border border-[#F3E5D5] bg-[#FFF7EE] p-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-[#1F1D1B] truncate">{list.name}</p>
                      <p className="text-[11px] text-[#5C554E]">
                        {list.productIds.length} products • Saved {list.date}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => loadSavedListToEnquiry(list.id)}
                        className="rounded-lg bg-[#C8430A] text-white px-3 py-1.5 text-[11px] font-bold cursor-pointer"
                      >
                        Load
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${list.name}`}
                        onClick={() => void removeSavedList(list.id)}
                        className="h-7 w-7 rounded-lg border border-[#EEDCC9] bg-white flex items-center justify-center text-[#8C8278] hover:text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmitEnquiry}
          className="lg:col-span-5 bg-white rounded-3xl border border-[#EEDCC9] p-6 space-y-4"
        >
          <h2 className="font-extrabold text-base text-[#1F1D1B]">Your Contact Details</h2>

          <div>
            <label htmlFor="enq-fullname" className="block text-xs font-bold mb-1">Full Name</label>
            <input
              id="enq-fullname"
              required
              autoComplete="name"
              value={fullName}
              onChange={(e) => setContactDraft((d) => ({ ...d, fullName: e.target.value }))}
              placeholder="e.g., Karthik Subramanian"
              className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="enq-phone" className="block text-xs font-bold mb-1">WhatsApp / Mobile</label>
              <input
                id="enq-phone"
                required
                autoComplete="tel"
                value={phone}
                onChange={(e) => setContactDraft((d) => ({ ...d, phone: e.target.value }))}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="enq-city" className="block text-xs font-bold mb-1">City / Town</label>
              <input
                id="enq-city"
                required
                autoComplete="address-level2"
                value={city}
                onChange={(e) => setContactDraft((d) => ({ ...d, city: e.target.value }))}
                placeholder="e.g., Madurai"
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label htmlFor="enq-notes" className="block text-xs font-bold mb-1">
              Bulk Quantity / Information Needed (Optional)
            </label>
            <textarea
              id="enq-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ask about carton rates, corporate hampers, or delivery date..."
              className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-2xl bg-[#FDF4EA] border border-[#EEDCC9] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#1F1D1B]">
              <span>Live WhatsApp Message Preview</span>
              <MessageCircle className="w-4 h-4 text-[#15803D]" />
            </div>
            <pre className="whitespace-pre-wrap font-sans text-[11px] leading-relaxed text-[#5C554E]">
              {liveMessage}
            </pre>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[#5C554E] cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 accent-[#C8430A]"
            />
            <span>
              I consent to {showroom.brandName} contacting me via WhatsApp or phone regarding this
              enquiry.
            </span>
          </label>

          <div className="space-y-2.5 pt-1">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={trackWhatsappClick}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-xs py-3.5"
            >
              <MessageCircle className="w-4 h-4" /> CONTINUE TO WHATSAPP
            </a>
            <button
              type="submit"
              disabled={submitting || !consent || selectedProducts.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs py-3.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />{" "}
              {submitting ? "SUBMITTING..." : "SUBMIT ENQUIRY TO SHOP"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
