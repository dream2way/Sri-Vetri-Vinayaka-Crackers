"use client";

import React, { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  IndianRupee,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  Upload,
  X,
} from "lucide-react";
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

type PayFilter = "all" | "paid" | "partial" | "unpaid";

const PAYMENT_STATUSES: OrderRecord["paymentStatus"][] = [
  "COD Pending",
  "Paid",
  "Partial",
  "Awaiting Gateway",
  "Failed",
  "Refunded",
];

function isAbandonedUnpaid(o: OrderRecord): boolean {
  return (
    o.status === "Pending" &&
    o.paymentStatus !== "Paid" &&
    o.paymentStatus !== "Partial" &&
    o.paymentStatus !== "COD Pending"
  );
}

function getEffectivePaid(o: OrderRecord): number {
  if (o.paymentStatus === "Paid") return o.total;
  if (o.paymentStatus === "Partial") return Math.max(0, Number(o.paidAmount || 0));
  return 0;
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
    case "Partial":
      return "bg-[#FEF3C7] text-[#B45309]";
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

function parseMigratedText(raw: string): Record<string, unknown>[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  if (trimmed.startsWith("[")) {
    const parsed = JSON.parse(trimmed);
    return Array.isArray(parsed) ? parsed : [];
  }
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];

  const splitCsvLine = (line: string) => {
    const cells: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        cells.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    cells.push(cur.trim());
    return cells;
  };

  const firstCells = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const hasHeader =
    firstCells.includes("customername") ||
    firstCells.includes("customer") ||
    firstCells.includes("name") ||
    firstCells.includes("phone") ||
    firstCells.includes("total");
  const dataLines = hasHeader ? lines.slice(1) : lines;

  return dataLines.map((line) => {
    const cols = splitCsvLine(line);
    if (hasHeader) {
      const getCol = (...names: string[]) => {
        const idx = firstCells.findIndex((h) => names.includes(h));
        return idx >= 0 ? cols[idx] || "" : "";
      };
      return {
        id: getCol("orderid", "id"),
        date: getCol("date", "orderdate"),
        customerName: getCol("customername", "customer", "name"),
        customerPhone: getCol("customerphone", "phone", "mobile"),
        customerEmail: getCol("customeremail", "email"),
        city: getCol("city") || "Sivakasi",
        pincode: getCol("pincode", "pin") || "626123",
        address: getCol("address") || "Migrated Order",
        total: Number(getCol("total", "amount") || 0),
        paymentStatus: getCol("paymentstatus", "payment") || "Paid",
        paidAmount: Number(getCol("paidamount", "paid") || 0),
        status: getCol("status") || "Delivered",
        itemsSummary: getCol("items", "itemssummary", "summary") || "Historical Order",
      };
    }
    return {
      id: cols[0] || "",
      customerName: cols[1] || "",
      customerPhone: cols[2] || "",
      city: cols[3] || "Sivakasi",
      address: cols[4] || "Migrated Order",
      total: Number(cols[5] || 0),
      paymentStatus: cols[6] || "Paid",
      status: cols[7] || "Delivered",
    };
  });
}

function AdminOrdersContent() {
  const searchParams = useSearchParams();
  const queryOrderId = searchParams.get("id") || "";
  const { orders, products, updateOrderStatus, deleteOrder, refreshBootstrap, showToast } =
    useStore();

  const [tab, setTab] = useState<(typeof TABS)[number]>("All");
  const [payFilter, setPayFilter] = useState<PayFilter>("all");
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
  const [mPayStatus, setMPayStatus] = useState<"Paid" | "Partial" | "COD Pending">("Paid");
  const [mPaidAmount, setMPaidAmount] = useState("");
  const [mItems, setMItems] = useState<{ productId: string; qty: number }[]>([]);
  const [mSaving, setMSaving] = useState(false);
  const [mError, setMError] = useState<string | null>(null);

  // Edit Order Customer/Address Modal State
  const [editOpen, setEditOpen] = useState(false);
  const [eName, setEName] = useState("");
  const [ePhone, setEPhone] = useState("");
  const [eEmail, setEEmail] = useState("");
  const [eCity, setECity] = useState("");
  const [eAddress, setEAddress] = useState("");
  const [ePincode, setEPincode] = useState("");
  const [eSaving, setESaving] = useState(false);
  const [eError, setEError] = useState<string | null>(null);

  // Migrate Orders Modal State
  const [migrateOpen, setMigrateOpen] = useState(false);
  const [migrateText, setMigrateText] = useState("");
  const [migrating, setMigrating] = useState(false);
  const [migrateError, setMigrateError] = useState<string | null>(null);

  const financialKpis = useMemo(() => {
    const paidOrders = orders.filter((o) => o.paymentStatus === "Paid").length;
    const partialOrders = orders.filter((o) => o.paymentStatus === "Partial").length;
    const unpaidOrders = orders.filter(
      (o) => o.paymentStatus !== "Paid" && o.paymentStatus !== "Partial"
    ).length;
    const revenuePaid = orders.reduce((sum, o) => {
      if (o.status === "Cancelled" || o.paymentStatus === "Refunded") return sum;
      return sum + getEffectivePaid(o);
    }, 0);
    return {
      total: orders.length,
      paidOrders,
      partialOrders,
      unpaidOrders,
      revenuePaid,
    };
  }, [orders]);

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

        const matchPay =
          payFilter === "all"
            ? true
            : payFilter === "paid"
              ? o.paymentStatus === "Paid"
              : payFilter === "partial"
                ? o.paymentStatus === "Partial"
                : o.paymentStatus !== "Paid" && o.paymentStatus !== "Partial";

        const q = search.trim().toLowerCase();
        const matchSearch =
          !q ||
          o.id.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.city.toLowerCase().includes(q) ||
          o.customerPhone.toLowerCase().includes(q) ||
          o.customerEmail.toLowerCase().includes(q) ||
          o.address.toLowerCase().includes(q);
        return matchTab && matchPay && matchSearch;
      }),
    [orders, tab, payFilter, search]
  );

  const activeTargetId = selectedId || queryOrderId;
  const selected = filtered.find((o) => o.id === activeTargetId) ?? filtered[0] ?? null;

  const [draft, setDraft] = useState<{
    id: string;
    status?: OrderRecord["status"];
    paymentStatus?: OrderRecord["paymentStatus"];
    paidAmount?: number;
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
  const nextPaidAmount: number =
    draft && selected && draft.id === selected.id && draft.paidAmount !== undefined
      ? draft.paidAmount
      : selected
        ? getEffectivePaid(selected)
        : 0;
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
      nextStatus === "Cancelled" ? cancellationReason : undefined,
      {
        paidAmount: nextPaymentStatus === "Partial" ? nextPaidAmount : undefined,
      }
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

  const handleDeleteOrder = async (target?: OrderRecord) => {
    const ord = target ?? selected;
    if (!ord) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(`Permanently delete unpaid order ${ord.id}?`)
    ) {
      return;
    }
    setErrorMsg(null);
    setDeleting(true);
    const res = await deleteOrder(ord.id);
    setDeleting(false);
    if (!res.ok) {
      setErrorMsg(res.error || "Failed to delete order");
    } else {
      setDraft(null);
    }
  };

  const openEditDetails = (ord: OrderRecord) => {
    setSelectedId(ord.id);
    setEName(ord.customerName);
    setEPhone(ord.customerPhone);
    setEEmail(ord.customerEmail || "");
    setECity(ord.city);
    setEAddress(ord.address);
    setEPincode(ord.pincode);
    setEError(null);
    setEditOpen(true);
  };

  const handleSaveEditedDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setEError(null);
    setESaving(true);
    const res = await updateOrderStatus(
      selected.id,
      selected.status,
      selected.trackingNumber,
      selected.paymentStatus,
      selected.cancellationReason,
      {
        paidAmount:
          selected.paymentStatus === "Partial" ? selected.paidAmount : undefined,
        customerDetails: {
          customerName: eName,
          customerPhone: ePhone,
          customerEmail: eEmail,
          city: eCity,
          address: eAddress,
          pincode: ePincode,
        },
      }
    );
    setESaving(false);
    if (!res.ok) {
      setEError(res.error || "Could not update order details");
      return;
    }
    setEditOpen(false);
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
          ...(mPayStatus === "Partial" ? { paidAmount: Number(mPaidAmount || 0) } : {}),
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
      setMPaidAmount("");
      setMItems([]);
      showToast(`Created order ${data.order.id}`);
    } catch {
      setMError("Network error while creating order.");
    } finally {
      setMSaving(false);
    }
  };

  const handleMigrateOrders = async (e: React.FormEvent) => {
    e.preventDefault();
    setMigrateError(null);
    let parsed: Record<string, unknown>[] = [];
    try {
      parsed = parseMigratedText(migrateText);
    } catch {
      setMigrateError("Invalid CSV/JSON format. Check syntax and try again.");
      return;
    }
    if (parsed.length === 0) {
      setMigrateError("Paste valid CSV or JSON rows (max 100 per import).");
      return;
    }
    setMigrating(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ migrate: true, orders: parsed }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMigrateError(data.error || "Migration failed.");
        return;
      }
      await refreshBootstrap();
      setMigrateText("");
      setMigrateOpen(false);
      showToast(
        `Migrated ${data.importedCount ?? 0} order(s)${
          data.skippedCount ? ` (${data.skippedCount} skipped)` : ""
        }`
      );
    } catch {
      setMigrateError("Network error while migrating orders.");
    } finally {
      setMigrating(false);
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
      "Paid Amount",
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
        getEffectivePaid(o),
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

  const availableProducts = products.filter(
    (p) => (p.status === "Published" || p.status === "Internal") && p.stock > 0
  );

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              Order Management ({orders.length})
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
              View orders, record walk-in &amp; partial payments, migrate historical orders, and manage GST invoices.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMError(null);
                if (mItems.length === 0 && availableProducts[0]) {
                  setMItems([{ productId: availableProducts[0].id, qty: 1 }]);
                }
                setManualOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white px-3.5 py-2.5 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Create Manual Order
            </button>
            <button
              type="button"
              onClick={() => {
                setMigrateError(null);
                setMigrateOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] hover:bg-[#FDE68A] text-[#92400E] px-3.5 py-2.5 text-xs font-bold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Migrate Orders
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-white hover:border-[#C8430A] disabled:opacity-50 px-3.5 py-2.5 text-xs font-bold text-[#1F1D1B] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#C8430A]" /> Export CSV
            </button>
          </div>
        </div>

        {/* 4 Financial KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#5C554E] font-medium">
              <span>Total Orders</span>
              <ShoppingBag className="w-4 h-4 text-[#2563EB]" />
            </div>
            <p className="text-2xl font-extrabold text-[#1F1D1B]">{financialKpis.total}</p>
          </div>
          <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#5C554E] font-medium">
              <span>Paid Orders</span>
              <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
            </div>
            <p className="text-2xl font-extrabold text-[#1F1D1B]">{financialKpis.paidOrders}</p>
          </div>
          <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#5C554E] font-medium">
              <span>Partial Payments</span>
              <AlertCircle className="w-4 h-4 text-[#D97706]" />
            </div>
            <p className="text-2xl font-extrabold text-[#1F1D1B]">{financialKpis.partialOrders}</p>
          </div>
          <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-1">
            <div className="flex items-center justify-between text-xs text-[#5C554E] font-medium">
              <span>Total Revenue (Paid)</span>
              <IndianRupee className="w-4 h-4 text-[#15803D]" />
            </div>
            <p className="text-2xl font-extrabold text-[#1F1D1B]">
              {formatINR(financialKpis.revenuePaid)}
            </p>
          </div>
        </div>

        {/* Search & Payment Filter Pills */}
        <div className="bg-white rounded-2xl border border-[#EEDCC9] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-[#8C8278] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Search order number, customer name, email, phone or address"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search order number, customer name, phone or address..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] pl-9 pr-3 py-2 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: `All ${financialKpis.total}` },
                  { id: "paid", label: `Paid ${financialKpis.paidOrders}` },
                  { id: "partial", label: `Partial ${financialKpis.partialOrders}` },
                  { id: "unpaid", label: `Unpaid ${financialKpis.unpaidOrders}` },
                ] as const
              ).map((pf) => (
                <button
                  key={pf.id}
                  type="button"
                  onClick={() => setPayFilter(pf.id)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    payFilter === pf.id
                      ? "bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]"
                      : "bg-[#FFF7EE] text-[#5C554E] border border-[#EEDCC9]"
                  }`}
                >
                  {pf.label}
                </button>
              ))}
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
                      ? orders.filter((o) => o.status === "Pending" && !isAbandonedUnpaid(o))
                          .length
                      : orders.filter((o) => o.status === t).length;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold cursor-pointer ${
                    tab === t
                      ? "bg-[#C8430A] text-white"
                      : "bg-[#FFF7EE] border border-[#EEDCC9] text-[#5C554E]"
                  }`}
                >
                  {t} ({count})
                </button>
              );
            })}
          </div>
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
                const paidVal = getEffectivePaid(ord);
                const canDeleteRow =
                  isAbandonedUnpaid(ord) ||
                  (ord.status === "Cancelled" &&
                    ord.paymentStatus !== "Paid" &&
                    ord.paymentStatus !== "Refunded");
                return (
                  <div
                    key={ord.id}
                    className={`bg-white rounded-2xl border p-4 transition-all ${
                      selected?.id === ord.id
                        ? "border-[#C8430A] ring-1 ring-[#C8430A]"
                        : "border-[#EEDCC9]"
                    } ${abandoned ? "opacity-80" : ""}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleSelect(ord)}
                        className="text-left flex-1 cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-extrabold text-sm text-[#1F1D1B]">{ord.id}</span>
                          <span className="text-xs font-bold text-[#5C554E]">
                            {ord.customerName} • {ord.customerPhone}
                          </span>
                        </div>
                        <p className="text-xs text-[#5C554E] mt-1">
                          {ord.date} • {ord.city} • {ord.items.length} items •{" "}
                          <strong className="text-[#1F1D1B]">{formatINR(ord.total)}</strong>
                          {ord.paymentStatus === "Partial" && (
                            <span className="text-[#B45309] font-semibold">
                              {" "}
                              (Paid {formatINR(paidVal)} / Bal {formatINR(Math.max(0, ord.total - paidVal))})
                            </span>
                          )}
                        </p>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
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
                        <Link
                          href={`/orders/${ord.id}/invoice`}
                          aria-label={`Invoice for ${ord.id}`}
                          className="h-7 w-7 rounded-lg border border-[#EEDCC9] flex items-center justify-center text-[#5C554E] hover:text-[#C8430A]"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditDetails(ord)}
                          aria-label={`Edit details for ${ord.id}`}
                          className="h-7 w-7 rounded-lg border border-[#EEDCC9] flex items-center justify-center text-[#5C554E] hover:text-[#2563EB] cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {canDeleteRow && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteOrder(ord)}
                            aria-label={`Delete ${ord.id}`}
                            className="h-7 w-7 rounded-lg border border-[#FECACA] bg-[#FEE2E2]/50 flex items-center justify-center text-[#991B1B] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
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
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openEditDetails(selected)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit Customer
                  </button>
                  <Link
                    href={`/orders/${selected.id}/invoice`}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#C8430A] hover:underline"
                  >
                    <FileText className="w-3.5 h-3.5" /> GST Invoice
                  </Link>
                </div>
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
                {selected.paymentStatus === "Partial" && (
                  <p className="text-[#B45309] font-bold">
                    Paid: {formatINR(getEffectivePaid(selected))} • Balance Due:{" "}
                    {formatINR(Math.max(0, selected.total - getEffectivePaid(selected)))}
                  </p>
                )}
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
                          paidAmount: nextPaidAmount,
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
                      onChange={(e) => {
                        const ps = e.target.value as OrderRecord["paymentStatus"];
                        setDraft({
                          id: selected.id,
                          status: nextStatus,
                          paymentStatus: ps,
                          paidAmount:
                            ps === "Partial"
                              ? nextPaidAmount > 0 && nextPaidAmount < selected.total
                                ? nextPaidAmount
                                : Math.max(1, Math.round(selected.total / 2))
                              : ps === "Paid"
                                ? selected.total
                                : 0,
                          tracking,
                          cancellationReason,
                        });
                      }}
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

                {nextPaymentStatus === "Partial" && (
                  <div className="rounded-xl bg-[#FEF3C7]/60 border border-[#FDE68A] p-3 space-y-1.5">
                    <label htmlFor="ord-paid-amt" className="block text-xs font-bold text-[#92400E]">
                      Amount Received / Partial Paid (₹)
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        id="ord-paid-amt"
                        type="number"
                        min={1}
                        max={Math.max(1, selected.total - 1)}
                        value={nextPaidAmount || ""}
                        onChange={(e) =>
                          setDraft({
                            id: selected.id,
                            status: nextStatus,
                            paymentStatus: nextPaymentStatus,
                            paidAmount: Number(e.target.value || 0),
                            tracking,
                            cancellationReason,
                          })
                        }
                        className="w-36 rounded-lg border border-[#EEDCC9] bg-white px-3 py-1.5 text-xs font-bold"
                      />
                      <span className="text-[11px] font-bold text-[#B45309]">
                        Balance Due: {formatINR(Math.max(0, selected.total - (nextPaidAmount || 0)))}
                      </span>
                    </div>
                  </div>
                )}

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
                          paidAmount: nextPaidAmount,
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
                          paidAmount: nextPaidAmount,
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
                      onClick={() => void handleDeleteOrder()}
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
                Create Showroom / Walk-in Order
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
                  <div>
                    <label htmlFor="mo-city" className="block font-bold mb-1">City</label>
                    <input
                      id="mo-city"
                      value={mCity}
                      onChange={(e) => setMCity(e.target.value)}
                      className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                    />
                  </div>
                  <div>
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
                    onChange={(e) =>
                      setMPayStatus(e.target.value as "Paid" | "Partial" | "COD Pending")
                    }
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 font-semibold"
                  >
                    <option value="Paid">Paid</option>
                    <option value="Partial">Partial Payment</option>
                    <option value="COD Pending">COD Pending</option>
                  </select>
                </div>
              </div>

              {mPayStatus === "Partial" && (
                <div>
                  <label htmlFor="mo-partial-amt" className="block font-bold mb-1 text-[#92400E]">
                    Advance / Partial Amount Received (₹)
                  </label>
                  <input
                    id="mo-partial-amt"
                    type="number"
                    required
                    min={1}
                    value={mPaidAmount}
                    onChange={(e) => setMPaidAmount(e.target.value)}
                    placeholder="e.g., 1000"
                    className="w-full rounded-xl border border-[#FDE68A] bg-[#FEF3C7]/40 px-3 py-2 font-bold"
                  />
                </div>
              )}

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
                          {p.name}
                          {p.status === "Internal" ? " [Internal]" : ""} ({formatINR(p.price)},{" "}
                          {p.stock} left)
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

      {/* Edit Order Customer / Shipping Details Dialog */}
      <Dialog.Root open={editOpen} onOpenChange={setEditOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[92vw] max-w-md bg-white rounded-3xl border border-[#EEDCC9] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <Dialog.Title className="font-extrabold text-base text-[#1F1D1B]">
                Edit Customer &amp; Delivery ({selected?.id})
              </Dialog.Title>
              <Dialog.Close className="h-8 w-8 rounded-full border border-[#EEDCC9] flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </Dialog.Close>
            </div>
            {eError && (
              <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3 py-2 text-xs font-bold">
                {eError}
              </div>
            )}
            <form onSubmit={handleSaveEditedDetails} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Customer Name</label>
                <input
                  required
                  value={eName}
                  onChange={(e) => setEName(e.target.value)}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Phone</label>
                  <input
                    required
                    value={ePhone}
                    onChange={(e) => setEPhone(e.target.value)}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Email</label>
                  <input
                    type="email"
                    value={eEmail}
                    onChange={(e) => setEEmail(e.target.value)}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">City</label>
                  <input
                    required
                    value={eCity}
                    onChange={(e) => setECity(e.target.value)}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Pincode</label>
                  <input
                    required
                    value={ePincode}
                    onChange={(e) => setEPincode(e.target.value)}
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                  />
                </div>
              </div>
              <div>
                <label className="block font-bold mb-1">Address</label>
                <input
                  required
                  value={eAddress}
                  onChange={(e) => setEAddress(e.target.value)}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                />
              </div>
              <button
                type="submit"
                disabled={eSaving}
                className="w-full rounded-xl bg-[#C8430A] text-white font-bold py-3 cursor-pointer disabled:opacity-50"
              >
                {eSaving ? "Saving..." : "Save Order Details"}
              </button>
            </form>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Migrate Orders Dialog */}
      <Dialog.Root open={migrateOpen} onOpenChange={setMigrateOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 bg-black/50 z-50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[94vw] max-w-lg bg-white rounded-3xl border border-[#EEDCC9] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <Dialog.Title className="font-extrabold text-base text-[#1F1D1B]">
                Migrate Historical Orders
              </Dialog.Title>
              <Dialog.Close className="h-8 w-8 rounded-full border border-[#EEDCC9] flex items-center justify-center cursor-pointer">
                <X className="w-4 h-4" />
              </Dialog.Close>
            </div>
            <p className="text-xs text-[#5C554E]">
              Paste CSV (with header row like <code>Order ID,Customer Name,Phone,City,Address,Total,Payment Status,Status</code>) or JSON array, or upload a <code>.csv</code> file.
            </p>
            {migrateError && (
              <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3 py-2 text-xs font-bold">
                {migrateError}
              </div>
            )}
            <form onSubmit={handleMigrateOrders} className="space-y-3 text-xs">
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 font-bold text-[#1F1D1B] cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-[#C8430A]" /> Choose CSV File
                <input
                  type="file"
                  accept=".csv,text/csv,.json"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) {
                      setMigrateText(await f.text());
                    }
                    e.target.value = "";
                  }}
                  className="sr-only"
                />
              </label>
              <textarea
                rows={7}
                value={migrateText}
                onChange={(e) => setMigrateText(e.target.value)}
                placeholder={`Order ID,Customer Name,Phone,City,Address,Total,Payment Status,Status\nORD-2026-101,Ramesh Kumar,9876543210,Coimbatore,12 Main St,5046,Paid,Delivered`}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] p-3 font-mono text-[11px]"
              />
              <button
                type="submit"
                disabled={migrating}
                className="w-full rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white font-bold py-3 cursor-pointer disabled:opacity-50"
              >
                {migrating ? "Migrating Orders..." : "Import Orders"}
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
