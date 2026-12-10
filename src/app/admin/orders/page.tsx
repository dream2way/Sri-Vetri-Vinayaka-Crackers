"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FileText, Search, Truck } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import type { OrderRecord } from "@/data/store";
import { formatINR } from "@/lib/utils";

const TABS: ("All" | OrderRecord["status"])[] = [
  "All",
  "Pending",
  "Confirmed",
  "Packed",
  "Dispatched",
  "Delivered",
  "Cancelled",
];

export default function AdminOrdersPage() {
  const { orders, updateOrderStatus } = useStore();
  const [tab, setTab] = useState<(typeof TABS)[number]>("All");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(orders[0]?.id ?? "");
  const [saving, setSaving] = useState(false);

  const filtered = orders.filter((o) => {
    const matchTab = tab === "All" || o.status === tab;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      o.id.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.city.toLowerCase().includes(q) ||
      o.customerPhone.toLowerCase().includes(q);
    return matchTab && matchSearch;
  });

  const selected = orders.find((o) => o.id === selectedId) ?? filtered[0] ?? orders[0];
  const [draft, setDraft] = useState<{
    id: string;
    status?: OrderRecord["status"];
    tracking?: string;
  } | null>(null);

  const nextStatus: OrderRecord["status"] =
    draft && selected && draft.id === selected.id && draft.status !== undefined
      ? draft.status
      : (selected?.status ?? "Confirmed");
  const tracking =
    draft && selected && draft.id === selected.id && draft.tracking !== undefined
      ? draft.tracking
      : (selected?.trackingNumber ?? "");

  const handleSelect = (ord: OrderRecord) => {
    setSelectedId(ord.id);
    setDraft(null);
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    const res = await updateOrderStatus(selected.id, nextStatus, tracking);
    setSaving(false);
    if (res.ok) setDraft(null);
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              Order Management &amp; Fulfillment ({orders.length})
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
              Update order packing status, assign parcel courier tracking, and preview GST invoices.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#8C8278] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              aria-label="Search orders by ID, customer, or city"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, name, city, phone..."
              className="w-full rounded-xl border border-[#EEDCC9] bg-white pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => {
            const count =
              t === "All" ? orders.length : orders.filter((o) => o.status === t).length;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                  tab === t
                    ? "bg-[#C8430A] text-white"
                    : "bg-white border border-[#EEDCC9] text-[#5C554E]"
                }`}
              >
                {t} ({count})
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-3">
            {filtered.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#EEDCC9] p-8 text-center text-xs text-[#5C554E]">
                No orders match the current filter.
              </div>
            ) : (
              filtered.map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => handleSelect(ord)}
                  className={`w-full text-left bg-white rounded-2xl border p-4 transition-all cursor-pointer ${
                    selected?.id === ord.id
                      ? "border-[#C8430A] ring-1 ring-[#C8430A]"
                      : "border-[#EEDCC9]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-sm text-[#1F1D1B]">
                      {ord.id} • {ord.customerName}
                    </span>
                    <span className="rounded-full bg-[#FEF3C7] text-[#92400E] px-2.5 py-0.5 text-[11px] font-bold">
                      {ord.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#5C554E] mt-1">
                    {ord.city} • {ord.items.length} line items • {ord.paymentMethod} (
                    {ord.paymentStatus}) •{" "}
                    <strong className="text-[#1F1D1B]">{formatINR(ord.total)}</strong>
                  </p>
                </button>
              ))
            )}
          </div>

          {selected && (
            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-base text-[#1F1D1B]">{selected.id}</h2>
                <Link
                  href={`/orders/${selected.id}/invoice`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#C8430A] hover:underline"
                >
                  <FileText className="w-3.5 h-3.5" /> GST Invoice
                </Link>
              </div>

              <div className="rounded-xl bg-[#FFF7EE] border border-[#F3E5D5] p-4 text-xs space-y-1">
                <p className="font-bold text-[#1F1D1B]">{selected.customerName}</p>
                <p className="text-[#5C554E]">{selected.customerPhone}</p>
                <p className="text-[#5C554E]">
                  {selected.address}, {selected.city} – {selected.pincode}
                </p>
                <p className="text-[#5C554E] pt-1">
                  Payment: <strong>{selected.paymentMethod}</strong> ({selected.paymentStatus})
                  {selected.razorpayPaymentId ? ` • Txn: ${selected.razorpayPaymentId}` : ""}
                </p>
              </div>

              <div className="space-y-1.5 text-xs">
                <p className="font-bold text-[#1F1D1B]">Order Items</p>
                {selected.items.map((it) => (
                  <div key={it.sku} className="flex justify-between text-[#5C554E]">
                    <span>
                      {it.name} × {it.qty}
                    </span>
                    <span className="font-bold text-[#1F1D1B]">
                      {formatINR(it.unitPrice * it.qty)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-[#F3E5D5] space-y-3">
                <div>
                  <label htmlFor="ord-status" className="block text-xs font-bold mb-1">
                    Update Fulfillment Status
                  </label>
                  <select
                    id="ord-status"
                    value={nextStatus}
                    onChange={(e) =>
                      setDraft({
                        id: selected.id,
                        status: e.target.value as OrderRecord["status"],
                        tracking,
                      })
                    }
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs font-semibold"
                  >
                    {TABS.filter((t) => t !== "All").map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ord-tracking" className="block text-xs font-bold mb-1">
                    Parcel / Courier Tracking Number
                  </label>
                  <div className="relative">
                    <Truck className="w-4 h-4 text-[#8C8278] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="ord-tracking"
                      value={tracking}
                      onChange={(e) =>
                        setDraft({
                          id: selected.id,
                          status: nextStatus,
                          tracking: e.target.value,
                        })
                      }
                      placeholder="e.g., KPN-TN-441209"
                      className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] pl-9 pr-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="w-full rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs py-3 cursor-pointer"
                >
                  {saving ? "Saving Update..." : "Save Fulfillment Update"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
