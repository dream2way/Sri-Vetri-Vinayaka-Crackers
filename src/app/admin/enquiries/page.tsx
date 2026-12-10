"use client";

import React, { useState } from "react";
import { MessageCircle, Search } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import { formatWhatsappNumber } from "@/lib/utils";
import type { EnquiryRecord } from "@/data/store";

const TABS: ("All" | EnquiryRecord["status"])[] = [
  "All",
  "New",
  "Under Review",
  "Responded",
  "Closed",
];

export default function AdminEnquiriesPage() {
  const { enquiries, updateEnquiryStatus, showroom } = useStore();
  const [tab, setTab] = useState<(typeof TABS)[number]>("All");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(enquiries[0]?.id ?? "");
  const [saving, setSaving] = useState(false);

  const filtered = enquiries.filter((e) => {
    const matchTab = tab === "All" || e.status === tab;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      e.id.toLowerCase().includes(q) ||
      e.customerName.toLowerCase().includes(q) ||
      e.city.toLowerCase().includes(q) ||
      e.phone.toLowerCase().includes(q);
    return matchTab && matchSearch;
  });

  const selected = enquiries.find((e) => e.id === selectedId) ?? filtered[0] ?? enquiries[0];

  const [draft, setDraft] = useState<{
    id: string;
    status?: EnquiryRecord["status"];
    staffNote?: string;
  } | null>(null);

  const nextStatus: EnquiryRecord["status"] =
    draft && selected && draft.id === selected.id && draft.status !== undefined
      ? draft.status
      : (selected?.status ?? "New");
  const staffNote =
    draft && selected && draft.id === selected.id && draft.staffNote !== undefined
      ? draft.staffNote
      : (selected?.staffNote ?? "");

  const handleSelect = (enq: EnquiryRecord) => {
    setSelectedId(enq.id);
    setDraft(null);
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    const res = await updateEnquiryStatus(selected.id, nextStatus, staffNote);
    setSaving(false);
    if (res.ok) setDraft(null);
  };

  const replyPhone = formatWhatsappNumber(selected?.phone, showroom.whatsappNumber);
  const replyHref = selected
    ? `https://wa.me/${replyPhone}?text=${encodeURIComponent(
        `Hello ${selected.customerName}, regarding your ${showroom.brandName} enquiry (${selected.id}) for ${selected.itemNames.join(", ")}:`
      )}`
    : "#";

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              Showroom Operations &amp; Enquiries ({enquiries.length})
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
              Manage customer bulk quotes, WhatsApp leads, and internal showroom follow-up notes.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#8C8278] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              aria-label="Search enquiries by ID, customer, or city"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, customer, city..."
              className="w-full rounded-xl border border-[#EEDCC9] bg-white pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#EEDCC9] p-5 sm:p-6 space-y-4">
            <h2 className="font-extrabold text-base text-[#1F1D1B]">Enquiry Queue</h2>

            <div className="flex flex-wrap gap-2">
              {TABS.map((t) => {
                const count =
                  t === "All"
                    ? enquiries.length
                    : enquiries.filter((e) => e.status === t).length;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                      tab === t
                        ? "bg-[#C8430A] text-white"
                        : "bg-[#FDF4EA] text-[#5C554E]"
                    }`}
                  >
                    {t} ({count})
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              {filtered.length === 0 ? (
                <p className="text-xs text-[#5C554E] py-6 text-center">
                  No enquiries match this filter.
                </p>
              ) : (
                filtered.map((enq) => (
                  <button
                    key={enq.id}
                    type="button"
                    onClick={() => handleSelect(enq)}
                    className={`w-full text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                      selected?.id === enq.id
                        ? "border-[#C8430A] bg-[#FFF7EE]/50"
                        : "border-[#F3E5D5] bg-[#FFF7EE]/30"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-sm text-[#1F1D1B]">
                        {enq.id} • {enq.customerName}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          enq.status === "Responded"
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : enq.status === "Under Review"
                              ? "bg-[#FEF3C7] text-[#92400E]"
                              : enq.status === "Closed"
                                ? "bg-[#F3E5D5] text-[#5C554E]"
                                : "bg-[#FEE2E2] text-[#991B1B]"
                        }`}
                      >
                        {enq.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#5C554E] mt-1">
                      {enq.city} • {enq.itemNames.length} items • Submitted {enq.date}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>

          {selected && (
            <div className="lg:col-span-5 bg-white rounded-3xl border border-[#EEDCC9] p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-extrabold text-base text-[#1F1D1B]">
                  Enquiry Details: {selected.id}
                </h2>
                <a
                  href={replyHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#15803D] text-white px-2.5 py-1.5 text-[11px] font-bold"
                >
                  <MessageCircle className="w-3.5 h-3.5" /> Reply
                </a>
              </div>

              <div className="rounded-2xl bg-[#FDF4EA] border border-[#F3E5D5] p-4 text-xs space-y-1.5">
                <p>
                  <strong className="text-[#1F1D1B]">Customer:</strong> {selected.customerName}
                </p>
                <p>
                  <strong className="text-[#1F1D1B]">WhatsApp:</strong> {selected.phone}
                </p>
                <p>
                  <strong className="text-[#1F1D1B]">City:</strong> {selected.city}
                </p>
                <p>
                  <strong className="text-[#1F1D1B]">Items:</strong> {selected.itemNames.join(", ")}
                </p>
                <p>
                  <strong className="text-[#1F1D1B]">Message:</strong> {selected.notes}
                </p>
              </div>

              <div>
                <label htmlFor="enq-status-select" className="block text-xs font-bold mb-1">
                  Update Enquiry Status
                </label>
                <select
                  id="enq-status-select"
                  value={nextStatus}
                  onChange={(e) =>
                    setDraft({
                      id: selected.id,
                      status: e.target.value as EnquiryRecord["status"],
                      staffNote,
                    })
                  }
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-xs font-semibold"
                >
                  {TABS.filter((t) => t !== "All").map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="enq-staff-note" className="block text-xs font-bold mb-1">
                  Internal Staff Note
                </label>
                <textarea
                  id="enq-staff-note"
                  rows={3}
                  value={staffNote}
                  onChange={(e) =>
                    setDraft({
                      id: selected.id,
                      status: nextStatus,
                      staffNote: e.target.value,
                    })
                  }
                  placeholder="Note wholesale quote, showroom availability, or courier ETA shared..."
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-xs"
                />
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="w-full rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs py-3 cursor-pointer"
              >
                {saving ? "Saving Update..." : "Save Enquiry Update"}
              </button>
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
