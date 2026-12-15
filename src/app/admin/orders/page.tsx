"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { Download, FileText, Plus, Search, Trash2, Truck, X } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import type { OrderRecord } from "@/data/store";
import { formatINR } from "@/lib/utils";

const TABS: ("All" | OrderRecord["status"] | "Abandoned")[] = [
  "All",
  "Pending",
  "Confirmed",
  "Packed",
  "Dispatched",
  "Delivered",
  "Cancelled",
  "Abandoned",
];

const PAYMENT_STATUSES: OrderRecord["paymentStatus"][] = [
  "COD Pending",
  "Paid",
  "Awaiting Gateway",
  "Failed",
  "Refunded",
];

function isAbandonedUnpaid(o: OrderRecord): boolean {
  return (
    o.status === "Pending" &&
    o.paymentStatus !== "Paid" &&
    o.paymentStatus !== "COD Pending"
  );
}

function statusBadgeClass(status: OrderRecord["status"]): string {
  switch (status) {
    case "Delivered":
    case "Confirmed":
      return "bg-[#DCFCE7] text-[#15803D]";
    case "Packed":
    case "Dispatched":
      return "bg-[#DBEAFE] text-[#1D4ED8]";
    case "Cancelled":
      return "bg-[#FEE2E2] text-[#991B1B]";
    default:
      return "bg-[#FEF3C7] text-[#92400E]";
  }
}

function paymentBadgeClass(ps: OrderRecord["paymentStatus"]): string {
  switch (ps) {
    case "Paid":
      return "bg-[#DCFCE7] text-[#15803D]";
    case "COD Pending":
      return "bg-[#FEF3C7] text-[#92400E]";
    case "Refunded":
      return "bg-[#DBEAFE] text-[#1D4ED8]";
    default:
      return "bg-[#FEE2E2] text-[#991B1B]";
  }
}

function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  return `"${s.replace(/"/g, '""')}"`;
}

function AdminOrdersContent() {
  const searchParams = useSearchParams();
  const queryOrderId = searchParams.get("id") || "";
  const { orders, products, updateOrderStatus, deleteOrder, refreshBootstrap, showToast } =
    useStore();
  const [tab, setTab] = useState<(typeof TABS)[number]>("All");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState(queryOrderId);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Manual / Walk-in Order Modal State
  const [manualOpen, setManualOpen] = useState(false);
  const [mName, setMName] = useState("");
  const [mPhone, setMPhone] = useState("");
  const [mEmail, setMEmail] = useState("");
  const [mMode, setMMode] = useState<"pickup" | "delivery">("pickup");
  const [mCity, setMCity] = useState("Sivakasi");
  const [mPincode, setMPincode] = useState("626123");
  const [mAddress, setMAddress] = useState("");
  const [mPayMethod, setMPayMethod] = useState<OrderRecord["paymentMethod"]>("Cash on Delivery");
  const [mPayStatus, setMPayStatus] = useState<"Paid" | "COD Pending">("Paid");
  const [mItems, setMItems] = useState<{ productId: string; qty: number }[]>([]);
  const [mSaving, setMSaving] = useState(false);
  const [mError, setMError] = useState<string | null>(null);

  const filtered = useMemo(
    () =>
      orders.filter((o) => {
        const abandoned = isAbandonedUnpaid(o);
        const matchTab =
          tab === "All"
            ? true
            : tab === "Abandoned"
              ? abandoned
              : tab === "Pending"
                ? o.status === "Pending" && !abandoned
                : o.status === tab;
        const q = search.trim().toLowerCase();
        const matchSearch =
          !q ||
          o.id.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.city.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q);
        return matchTab && matchSearch;
      }),
    [orders, tab, search]
  );

  const activeTargetId = selectedId || queryOrderId;
  const selected = filtered.find((o) => o.id === activeTargetId) ?? filtered[0] ?? null;
  const [draft, setDraft] = useState<{
    id: string;
    status?: OrderRecord["status"];
    paymentStatus?: OrderRecord["paymentStatus"];
    tracking?: string;
    cancellationReason?: string;
  } | null>(null);

  const nextStatus: OrderRecord["status"] =
    draft && selected && draft.id === selected.id && draft.status !== undefined
      ? draft.status
      : (selected?.status ?? "Confirmed");
  const nextPaymentStatus: OrderRecord["paymentStatus"] =
    draft && selected && draft.id === selected.id && draft.paymentStatus !== undefined
      ? draft.paymentStatus
      : (selected?.paymentStatus ?? "COD Pending");
  const tracking =
    draft && selected && draft.id === selected.id && draft.tracking !== undefined
      ? draft.tracking
      : (selected?.trackingNumber ?? "");
  const cancellationReason =
    draft && selected && draft.id === selected.id && draft.cancellationReason !== undefined
      ? draft.cancellationReason
      : (selected?.cancellationReason ?? "");

  const handleSelect = (ord: OrderRecord) => {
    setSelectedId(ord.id);
    setDraft(null);
    setErrorMsg(null);
  };

  const handleSave = async () => {
    if (!selected) return;
    setErrorMsg(null);
    setSaving(true);
    const res = await updateOrderStatus(
      selected.id,
      nextStatus,
      tracking,
      nextPaymentStatus,
      nextStatus === "Cancelled" ? cancellationReason : undefined
    );
    setSaving(false);
    if (res.ok) {
      setDraft(null);
    } else {
      setErrorMsg(res.error || "Failed to update order");
    }
  };

  const canDeleteSelected = Boolean(
    selected &&
      (isAbandonedUnpaid(selected) ||
        (selected.status === "Cancelled" &&
          selected.paymentStatus !== "Paid" &&
          selected.paymentStatus !== "Refunded"))
  );

  const handleDeleteOrder = async () => {
    if (!selected || !canDeleteSelected) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Permanently delete unpaid order ${selected.id}?`)
    ) {
      return;
    }
    setErrorMsg(null);
    setDeleting(true);
    const res = await deleteOrder(selected.id);
    setDeleting(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Failed to delete order");
    } else {
      setDraft(null);
    }
  };

  const handleCreateManualOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = mItems.filter((it) => it.productId && it.qty >= 1);
    if (validItems.length === 0) {
      setMError("Select at least one product with quantity >= 1.");
      return;
    }
    setMError(null);
    setMSaving(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: mName.trim(),
          customerPhone: mPhone.trim(),
          customerEmail: mEmail.trim(),
          deliveryMode: mMode,
          city: mCity.trim(),
          pincode: mPincode.trim(),
          address: mAddress.trim(),
          paymentMethod: mPayMethod,
          paymentStatus: mPayStatus,
          items: validItems,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.order) {
        setMError(data.error || "Could not create manual order.");
        return;
      }
      await refreshBootstrap();
      setSelectedId(data.order.id);
      setManualOpen(false);
      setMName("");
      setMPhone("");
      setMEmail("");
      setMAddress("");
      setMItems([]);
      showToast(`Created order ${data.order.id}`);
    } catch {
      setMError("Network error while creating order.");
    } finally {
      setMSaving(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Order ID",
      "Date",
      "Customer",
      "Phone",
      "Email",
      "City",
      "Pincode",
      "Status",
      "Payment Method",
      "Payment Status",
      "Subtotal",
      "Discount",
      "GST",
      "Shipping",
      "Total",
      "Tracking",
      "Cancellation Reason",
    ];
    const rows = filtered.map((o) =>
      [
        o.id,
        o.date,
        o.customerName,
        o.customerPhone,
        o.customerEmail,
        o.city,
        o.pincode,
        o.status,
        o.paymentMethod,
        o.paymentStatus,
        o.subtotal,
        o.discount,
        o.gst,
        o.shipping,
        o.total,
        o.trackingNumber || "",
        o.cancellationReason || "",
      ]
        .map(csvEscape)
        .join(",")
    );
    const csv = [header.map(csvEscape).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `svv-orders-${tab.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const availableProducts = products.filter((p) => p.status === "Published" && p.stock > 0);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              Order Management &amp; Fulfillment ({orders.length})
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
              Update fulfillment &amp; payment status, create showroom/phone orders, assign tracking,
              and preview GST invoices.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#8C8278] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Search orders by ID, customer, phone, or city"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, name, city, phone..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-white pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-white hover:border-[#C8430A] disabled:opacity-50 px-3 py-2 text-xs font-bold text-[#1F1D1B] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#C8430A]" /> CSV
            </button>
            <button
              type="button"
              onClick={() => {
                setMError(null);
                if (mItems.length === 0 && availableProducts[0]) {
                  setMItems([{ productId: availableProducts[0].id, qty: 1 }]);
                }
                setManualOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white px-3.5 py-2 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> New Order
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => {
            const count =
              t === "All"
                ? orders.length
                : t === "Abandoned"
                  ? orders.filter(isAbandonedUnpaid).length
                  : t === "Pending"
                    ? orders.filter((o) => o.status === "Pending" && !isAbandonedUnpaid(o)).length
                    : orders.filter((o) => o.status === t).length;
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
              filtered.map((ord) => {
                const abandoned = isAbandonedUnpaid(ord);
                return (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => handleSelect(ord)}
                    className={`w-full text-left bg-white rounded-2xl border p-4 transition-all cursor-pointer ${
                      selected?.id === ord.id
                        ? "border-[#C8430A] ring-1 ring-[#C8430A]"
                        : "border-[#EEDCC9]"
                    } ${abandoned ? "opacity-80" : ""}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-extrabold text-sm text-[#1F1D1B]">
                        {ord.id} • {ord.customerName}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${paymentBadgeClass(
                            ord.paymentStatus
                          )}`}
                        >
                          {ord.paymentStatus}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(
                            ord.status
                          )}`}
                        >
                          {abandoned ? "Abandoned" : ord.status}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-[#5C554E] mt-1">
                      {ord.date} • {ord.city} • {ord.items.length} line items • {ord.paymentMethod} •{" "}
                      <strong className="text-[#1F1D1B]">{formatINR(ord.total)}</strong>
                    </p>
                  </button>
                );
              })
            )}
          </div>

          {selected && (
            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-extrabold text-base text-[#1F1D1B]">{selected.id}</h2>
                  <p className="text-[11px] text-[#5C554E]">Placed {selected.date}</p>
                </div>
                <Link
                  href={`/orders/${selected.id}/invoice`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#C8430A] hover:underline"
                >
                  <FileText className="w-3.5 h-3.5" /> GST Invoice
                </Link>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2 text-xs font-bold"
                >
                  {errorMsg}
                </div>
              )}

              <div className="rounded-xl bg-[#FFF7EE] border border-[#F3E5D5] p-4 text-xs space-y-1">
                <p className="font-bold text-[#1F1D1B]">{selected.customerName}</p>
                <p className="text-[#5C554E]">
                  {selected.customerPhone}
                  {selected.customerEmail ? ` • ${selected.customerEmail}` : ""}
                </p>
                <p className="text-[#5C554E]">
                  {selected.address}, {selected.city} – {selected.pincode}
                </p>
                {selected.deliverySlot && (
                  <p className="text-[#5C554E]">Slot: {selected.deliverySlot}</p>
                )}
                <p className="text-[#5C554E] pt-1">
                  Payment: <strong>{selected.paymentMethod}</strong> ({selected.paymentStatus})
                  {selected.razorpayPaymentId ? ` • Txn: ${selected.razorpayPaymentId}` : ""}
                </p>
              </div>

              <div className="space-y-1.5 text-xs">
                <p className="font-bold text-[#1F1D1B]">Order Items &amp; Totals</p>
                {selected.items.map((it, idx) => (
                  <div key={`${it.sku}-${idx}`} className="flex justify-between text-[#5C554E]">
                    <span>
                      {it.name} × {it.qty}
                    </span>
                    <span className="font-bold text-[#1F1D1B]">
                      {formatINR(it.unitPrice * it.qty)}
                    </span>
                  </div>
                ))}
                <div className="pt-2 mt-2 border-t border-[#F3E5D5] space-y-1 text-[11px] text-[#5C554E]">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-semibold text-[#1F1D1B]">{formatINR(selected.subtotal)}</span>
                  </div>
                  {selected.discount > 0 && (
                    <div className="flex justify-between text-[#15803D]">
                      <span>Discount</span>
                      <span className="font-semibold">−{formatINR(selected.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>GST</span>
                    <span className="font-semibold text-[#1F1D1B]">{formatINR(selected.gst)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Shipping</span>
                    <span className="font-semibold text-[#1F1D1B]">
                      {selected.shipping === 0 ? "FREE" : formatINR(selected.shipping)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-[#F3E5D5] text-xs font-extrabold text-[#1F1D1B]">
                    <span>Order Total</span>
                    <span>{formatINR(selected.total)}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#F3E5D5] space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="ord-status" className="block text-xs font-bold mb-1">
                      Fulfillment Status
                    </label>
                    <select
                      id="ord-status"
                      value={nextStatus}
                      onChange={(e) => {
                        const st = e.target.value as OrderRecord["status"];
                        setDraft({
                          id: selected.id,
                          status: st,
                          paymentStatus:
                            st !== "Cancelled" && nextPaymentStatus === "Refunded"
                              ? "Paid"
                              : nextPaymentStatus,
                          tracking,
                          cancellationReason,
                        });
                      }}
                      className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs font-semibold"
                    >
                      {TABS.filter((t) => t !== "All" && t !== "Abandoned").map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ord-payment-status" className="block text-xs font-bold mb-1">
                      Payment Status
                    </label>
                    <select
                      id="ord-payment-status"
                      value={nextPaymentStatus}
                      onChange={(e) =>
                        setDraft({
                          id: selected.id,
                          status: nextStatus,
                          paymentStatus: e.target.value as OrderRecord["paymentStatus"],
                          tracking,
                          cancellationReason,
                        })
                      }
                      className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs font-semibold"
                    >
                      {PAYMENT_STATUSES.map((ps) => (
                        <option key={ps} value={ps}>
                          {ps}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {nextStatus === "Cancelled" && (
                  <div>
                    <label htmlFor="ord-cancel-reason" className="block text-xs font-bold mb-1">
                      Cancellation / Refund Note
                    </label>
                    <input
                      id="ord-cancel-reason"
                      value={cancellationReason}
                      onChange={(e) =>
                        setDraft({
                          id: selected.id,
                          status: nextStatus,
                          paymentStatus: nextPaymentStatus,
                          tracking,
                          cancellationReason: e.target.value,
                        })
                      }
                      placeholder="e.g., Customer cancelled; refund ref RFD-102"
                      className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                    />
                  </div>
                )}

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
                          paymentStatus: nextPaymentStatus,
                          tracking: e.target.value,
                          cancellationReason,
                        })
                      }
                      placeholder="e.g., KPN-TN-441209"
                      className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] pl-9 pr-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={saving || deleting}
                    onClick={handleSave}
                    className="flex-1 rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs py-3 px-4 cursor-pointer"
                  >
                    {saving ? "Saving Update..." : "Save Fulfillment Update"}
                  </button>
                  {canDeleteSelected && (
                    <button
                      type="button"
                      disabled={saving || deleting}
                      onClick={handleDeleteOrder}
                      aria-label={`Delete unpaid order ${selected.id}`}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#FECACA] bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] font-bold text-xs px-3.5 py-3 cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {deleting ? "Deleting..." : "Delete"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Manual / Walk-in Order Modal */}
      <Dialog.Root open={manualOpen} onOpenChange={setManualOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[94vw] max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-3xl border border-[#EEDCC9] shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <Dialog.Title className="font-extrabold text-base text-[#1F1D1B]">
                Create Showroom / Phone Order
              </Dialog.Title>
              <Dialog.Close className="h-8 w-8 rounded-full border border-[#EEDCC9] flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </Dialog.Close>
            </div>
            {mError && (
              <div role="alert" className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3 py-2 text-xs font-bold">
                {mError}
              </div>
            )}
            <form onSubmit={handleCreateManualOrder} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="mo-name" className="block font-bold mb-1">Customer Name</label>
                  <input
                    id="mo-name"
                    required
                    value={mName}
                    onChange={(e) => setMName(e.target.value)}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="mo-phone" className="block font-bold mb-1">Phone / WhatsApp</label>
                  <input
                    id="mo-phone"
                    required
                    value={mPhone}
                    onChange={(e) => setMPhone(e.target.value)}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="mo-email" className="block font-bold mb-1">Email (optional)</label>
                  <input
                    id="mo-email"
                    type="email"
                    value={mEmail}
                    onChange={(e) => setMEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                  />
                </div>
                <div>
                  <label htmlFor="mo-mode" className="block font-bold mb-1">Fulfillment Mode</label>
                  <select
                    id="mo-mode"
                    value={mMode}
                    onChange={(e) => setMMode(e.target.value as "pickup" | "delivery")}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 font-semibold"
                  >
                    <option value="pickup">Showroom Pickup</option>
                    <option value="delivery">Parcel Delivery</option>
                  </select>
                </div>
              </div>

              {mMode === "delivery" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-1">
                    <label htmlFor="mo-city" className="block font-bold mb-1">City</label>
                    <input
                      id="mo-city"
                      value={mCity}
                      onChange={(e) => setMCity(e.target.value)}
                      className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label htmlFor="mo-pin" className="block font-bold mb-1">Pincode</label>
                    <input
                      id="mo-pin"
                      value={mPincode}
                      onChange={(e) => setMPincode(e.target.value)}
                      className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label htmlFor="mo-addr" className="block font-bold mb-1">Address</label>
                    <input
                      id="mo-addr"
                      required
                      value={mAddress}
                      onChange={(e) => setMAddress(e.target.value)}
                      className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="mo-pay-method" className="block font-bold mb-1">Payment Method</label>
                  <select
                    id="mo-pay-method"
                    value={mPayMethod}
                    onChange={(e) => setMPayMethod(e.target.value as OrderRecord["paymentMethod"])}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 font-semibold"
                  >
                    <option value="Cash on Delivery">Cash / Pay on Pickup</option>
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="Net Banking">Net Banking</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="mo-pay-status" className="block font-bold mb-1">Payment Status</label>
                  <select
                    id="mo-pay-status"
                    value={mPayStatus}
                    onChange={(e) => setMPayStatus(e.target.value as "Paid" | "COD Pending")}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 font-semibold"
                  >
                    <option value="Paid">Paid</option>
                    <option value="COD Pending">COD Pending</option>
                  </select>
                </div>
              </div>

              <div className="rounded-2xl bg-[#FFF7EE] border border-[#EEDCC9] p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#1F1D1B]">Order Line Items</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (availableProducts[0]) {
                        setMItems((prev) => [...prev, { productId: availableProducts[0].id, qty: 1 }]);
                      }
                    }}
                    className="text-[#C8430A] font-bold hover:underline cursor-pointer"
                  >
                    + Add Item
                  </button>
                </div>
                {mItems.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <select
                      aria-label={`Order item ${idx + 1}`}
                      value={it.productId}
                      onChange={(e) =>
                        setMItems((prev) =>
                          prev.map((row, i) => (i === idx ? { ...row, productId: e.target.value } : row))
                        )
                      }
                      className="col-span-8 rounded-lg border border-[#EEDCC9] bg-white px-2.5 py-1.5"
                    >
                      {availableProducts.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({formatINR(p.price)}, {p.stock} left)
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      aria-label={`Quantity for item ${idx + 1}`}
                      value={it.qty}
                      onChange={(e) =>
                        setMItems((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, qty: Math.max(1, Number(e.target.value) || 1) } : row
                          )
                        )
                      }
                      className="col-span-3 rounded-lg border border-[#EEDCC9] bg-white px-2.5 py-1.5"
                    />
                    <button
                      type="button"
                      aria-label={`Remove item ${idx + 1}`}
                      onClick={() => setMItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="col-span-1 text-[#8C8278] hover:text-[#991B1B] flex justify-center cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={mSaving}
                className="w-full rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold py-3 cursor-pointer"
              >
                {mSaving ? "Creating Order..." : "Create Order & Deduct Stock"}
              </button>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </AdminShell>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense
      fallback={
        <AdminShell>
          <div className="p-6 text-xs text-[#5C554E]">Loading orders...</div>
        </AdminShell>
      }
    >
      <AdminOrdersContent />
    </Suspense>
  );
}
