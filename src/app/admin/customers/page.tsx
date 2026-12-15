"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Download, KeyRound, Search, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import { formatINR, normalizeIndianPhone } from "@/lib/utils";

function csvEscape(v: unknown): string {
  return `"${String(v ?? "").replace(/"/g, '""')}"`;
}

export default function AdminCustomersPage() {
  const { customers, orders, enquiries, refreshBootstrap, showToast } = useStore();
  const [search, setSearch] = useState("");
  const [consentFilter, setConsentFilter] = useState<"all" | "opted-in" | "unsubscribed">("all");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const [editDraft, setEditDraft] = useState<{
    id: string;
    name: string;
    phone: string;
    city: string;
    whatsappConsent: boolean;
  } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [resettingPwd, setResettingPwd] = useState(false);
  const [deletingCustomer, setDeletingCustomer] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const filtered = customers.filter((c) => {
    const matchText =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.city.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search) ||
      c.email.toLowerCase().includes(search.toLowerCase());
    const matchConsent =
      consentFilter === "all" ||
      (consentFilter === "opted-in" && c.whatsappConsent) ||
      (consentFilter === "unsubscribed" && !c.whatsappConsent);
    return matchText && matchConsent;
  });

  const selected =
    customers.find((c) => c.id === selectedCustomerId) ?? filtered[0] ?? null;

  const activeDraft =
    selected && editDraft?.id === selected.id
      ? editDraft
      : selected
        ? {
            id: selected.id,
            name: selected.name,
            phone: selected.phone,
            city: selected.city,
            whatsappConsent: selected.whatsappConsent,
          }
        : null;

  const selectedNormPhone = selected?.phone
    ? normalizeIndianPhone(selected.phone)
    : "";
  const customerOrders = selected
    ? orders.filter((o) => {
        if (
          o.status === "Cancelled" ||
          (o.status === "Pending" &&
            o.paymentStatus !== "COD Pending" &&
            o.paymentStatus !== "Paid")
        ) {
          return false;
        }
        if (o.userId === selected.id) return true;
        const emailMatch =
          Boolean(selected.email) &&
          o.customerEmail.toLowerCase() === selected.email.toLowerCase();
        const phoneMatch =
          selectedNormPhone.length >= 10
            ? normalizeIndianPhone(o.customerPhone) === selectedNormPhone
            : Boolean(selected.phone) && o.customerPhone === selected.phone;
        return emailMatch || phoneMatch;
      })
    : [];
  const customerEnquiries = selected
    ? enquiries.filter((e) =>
        selectedNormPhone.length >= 10
          ? normalizeIndianPhone(e.phone) === selectedNormPhone
          : Boolean(selected.phone) && e.phone === selected.phone
      )
    : [];

  const handleSelectCustomer = (id: string) => {
    setSelectedCustomerId(id);
    setEditDraft(null);
    setNewPassword("");
    setActionError(null);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDraft || !selected) return;
    setActionError(null);
    setSavingProfile(true);
    try {
      const res = await fetch("/api/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selected.id,
          name: activeDraft.name,
          phone: activeDraft.phone,
          city: activeDraft.city,
          whatsappConsent: activeDraft.whatsappConsent,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(data.error || "Failed to update customer");
        return;
      }
      setEditDraft(null);
      await refreshBootstrap();
      showToast(`Updated ${activeDraft.name}`);
    } catch {
      setActionError("Network error while updating customer.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleResetCustomerPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (newPassword.length < 6) {
      setActionError("Password must be at least 6 characters.");
      return;
    }
    setActionError(null);
    setResettingPwd(true);
    try {
      const res = await fetch("/api/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selected.id,
          newPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(data.error || "Failed to reset password");
        return;
      }
      setNewPassword("");
      await refreshBootstrap();
      showToast(`Password reset for ${selected.name}`);
    } catch {
      setActionError("Network error while resetting password.");
    } finally {
      setResettingPwd(false);
    }
  };

  const handleDeleteCustomer = async () => {
    if (!selected) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        `Delete customer account "${selected.name}" (${selected.email})? Existing order records will remain.`
      )
    ) {
      return;
    }
    setActionError(null);
    setDeletingCustomer(true);
    try {
      const res = await fetch(`/api/customers?id=${encodeURIComponent(selected.id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(data.error || "Failed to delete customer");
        return;
      }
      setSelectedCustomerId(null);
      setEditDraft(null);
      await refreshBootstrap();
      showToast(`Removed customer ${selected.name}`);
    } catch {
      setActionError("Network error while deleting customer.");
    } finally {
      setDeletingCustomer(false);
    }
  };

  const handleExportCsv = () => {
    const header = [
      "Customer ID",
      "Name",
      "Email",
      "Phone",
      "City",
      "Orders",
      "Enquiries",
      "Total Spend",
      "WhatsApp Consent",
      "Joined Date",
    ];
    const rows = filtered.map((c) =>
      [
        c.id,
        c.name,
        c.email,
        c.phone,
        c.city,
        c.ordersCount,
        c.enquiriesCount,
        c.totalSpent,
        c.whatsappConsent ? "Opted In" : "Unsubscribed",
        c.joinedDate,
      ]
        .map(csvEscape)
        .join(",")
    );
    const csv = [header.map(csvEscape).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "svv-customers.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              Registered Customers ({customers.length})
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
              Buyer accounts, lifetime order spend, bulk enquiry history, WhatsApp consent, and support resets.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-4 h-4 text-[#8C8278] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Search customers by name, city, or phone"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, city, phone..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-white pl-9 pr-3 py-2 text-xs"
              />
            </div>
            <select
              aria-label="Filter by WhatsApp consent"
              value={consentFilter}
              onChange={(e) =>
                setConsentFilter(e.target.value as "all" | "opted-in" | "unsubscribed")
              }
              className="rounded-xl border border-[#EEDCC9] bg-white px-3 py-2 text-xs font-semibold"
            >
              <option value="all">All Consent States</option>
              <option value="opted-in">WhatsApp Opted In</option>
              <option value="unsubscribed">Unsubscribed</option>
            </select>
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-white hover:border-[#C8430A] disabled:opacity-50 px-3 py-2 text-xs font-bold text-[#1F1D1B] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#C8430A]" /> CSV
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#EEDCC9] p-5 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#F3E5D5] text-[#5C554E]">
                  <th className="py-2.5 font-semibold">Customer</th>
                  <th className="py-2.5 font-semibold">Phone</th>
                  <th className="py-2.5 font-semibold">City</th>
                  <th className="py-2.5 font-semibold">Orders</th>
                  <th className="py-2.5 font-semibold">Total Spend</th>
                  <th className="py-2.5 font-semibold">WhatsApp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3E5D5]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-[#5C554E]">
                      No customers match the current filters.
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => handleSelectCustomer(c.id)}
                      className={`cursor-pointer hover:bg-[#FFF7EE]/70 ${
                        selected?.id === c.id ? "bg-[#FFF7EE]" : ""
                      }`}
                    >
                      <td className="py-3">
                        <button
                          type="button"
                          onClick={() => handleSelectCustomer(c.id)}
                          aria-pressed={selected?.id === c.id}
                          className="text-left focus:outline-none focus-visible:underline cursor-pointer"
                        >
                          <p className="font-bold text-[#1F1D1B]">{c.name}</p>
                          <p className="text-[11px] text-[#5C554E]">{c.email}</p>
                        </button>
                      </td>
                      <td className="py-3 text-[#5C554E]">{c.phone}</td>
                      <td className="py-3 text-[#1F1D1B]">{c.city}</td>
                      <td className="py-3 font-bold">{c.ordersCount}</td>
                      <td className="py-3 font-extrabold text-[#C8430A]">
                        {formatINR(c.totalSpent)}
                      </td>
                      <td className="py-3">
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-bold ${
                            c.whatsappConsent
                              ? "bg-[#DCFCE7] text-[#15803D]"
                              : "bg-[#F3E5D5] text-[#5C554E]"
                          }`}
                        >
                          {c.whatsappConsent ? "Opted In" : "Unsubscribed"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {selected && activeDraft && (
            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-extrabold text-base text-[#1F1D1B]">
                    {selected.name}{" "}
                    {selected.active === false && (
                      <span className="ml-1 rounded-full bg-[#FEE2E2] text-[#991B1B] px-2 py-0.5 text-[10px]">
                        Suspended
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-[#5C554E]">
                    {selected.city} • Joined {selected.joinedDate}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={savingProfile || deletingCustomer}
                    onClick={async () => {
                      setActionError(null);
                      setSavingProfile(true);
                      try {
                        const nextActive = selected.active === false;
                        const res = await fetch("/api/customers", {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: selected.id, active: nextActive }),
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          setActionError(data.error || "Failed to update account status");
                          return;
                        }
                        await refreshBootstrap();
                        showToast(
                          nextActive
                            ? `Reactivated ${selected.name}`
                            : `Suspended ${selected.name}`
                        );
                      } catch {
                        setActionError("Network error while updating account status.");
                      } finally {
                        setSavingProfile(false);
                      }
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                      selected.active === false
                        ? "border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]"
                        : "border-[#FDE68A] bg-[#FEF3C7] text-[#92400E]"
                    }`}
                  >
                    {selected.active === false ? "Reactivate" : "Suspend"}
                  </button>
                  <button
                    type="button"
                    disabled={deletingCustomer}
                    onClick={handleDeleteCustomer}
                    aria-label={`Delete customer ${selected.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEE2E2] px-2.5 py-1 text-[11px] font-bold text-[#991B1B] cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="w-3 h-3" /> Remove
                  </button>
                </div>
              </div>

              {actionError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3 py-2 text-xs font-bold"
                >
                  {actionError}
                </div>
              )}

              <div className="rounded-xl bg-[#FFF7EE] border border-[#F3E5D5] p-3.5 text-xs space-y-1">
                <p>
                  <strong>Email:</strong> {selected.email}
                </p>
                <p>
                  <strong>Phone:</strong> {selected.phone || "—"}
                </p>
                <p>
                  <strong>Orders:</strong> {customerOrders.length} •{" "}
                  <strong>Enquiries:</strong> {customerEnquiries.length}
                </p>
              </div>

              <div className="space-y-2 text-xs">
                <p className="font-bold text-[#1F1D1B]">Recent Orders</p>
                {customerOrders.length === 0 ? (
                  <p className="text-[#5C554E]">No orders placed yet.</p>
                ) : (
                  customerOrders.slice(0, 3).map((ord) => (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between border-b border-[#F3E5D5] pb-2 gap-2"
                    >
                      <Link
                        href={`/admin/orders?id=${encodeURIComponent(ord.id)}`}
                        className="font-bold text-[#C8430A] hover:underline"
                      >
                        {ord.id}
                      </Link>
                      <span className="text-[#5C554E]">{ord.status}</span>
                      <span className="font-bold">{formatINR(ord.total)}</span>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2 text-xs">
                <p className="font-bold text-[#1F1D1B]">Recent Enquiries</p>
                {customerEnquiries.length === 0 ? (
                  <p className="text-[#5C554E]">No bulk enquiries submitted yet.</p>
                ) : (
                  customerEnquiries.slice(0, 3).map((enq) => (
                    <div
                      key={enq.id}
                      className="flex items-center justify-between border-b border-[#F3E5D5] pb-2 gap-2"
                    >
                      <Link
                        href={`/admin/enquiries?id=${encodeURIComponent(enq.id)}`}
                        className="font-bold text-[#C8430A] hover:underline truncate"
                      >
                        {enq.id}
                      </Link>
                      <span className="text-[#5C554E] truncate">{enq.itemsSummary}</span>
                      <span className="font-bold shrink-0">{enq.status}</span>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleSaveCustomer}
                className="pt-3 border-t border-[#F3E5D5] space-y-3 text-xs"
              >
                <p className="font-extrabold text-[#1F1D1B]">Edit Customer &amp; Consent</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="cust-edit-name" className="block font-bold mb-1">
                      Full Name
                    </label>
                    <input
                      id="cust-edit-name"
                      required
                      value={activeDraft.name}
                      onChange={(e) =>
                        setEditDraft({ ...activeDraft, name: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label htmlFor="cust-edit-city" className="block font-bold mb-1">
                      City
                    </label>
                    <input
                      id="cust-edit-city"
                      value={activeDraft.city}
                      onChange={(e) =>
                        setEditDraft({ ...activeDraft, city: e.target.value })
                      }
                      className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="cust-edit-phone" className="block font-bold mb-1">
                    Mobile Number
                  </label>
                  <input
                    id="cust-edit-phone"
                    value={activeDraft.phone}
                    onChange={(e) =>
                      setEditDraft({ ...activeDraft, phone: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                  />
                </div>
                <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeDraft.whatsappConsent}
                    onChange={(e) =>
                      setEditDraft({
                        ...activeDraft,
                        whatsappConsent: e.target.checked,
                      })
                    }
                    className="accent-[#15803D]"
                  />
                  <span>WhatsApp order &amp; offer alerts opted in</span>
                </label>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="w-full rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold py-2.5 cursor-pointer"
                >
                  {savingProfile ? "Saving..." : "Save Customer Details"}
                </button>
              </form>

              <form
                onSubmit={handleResetCustomerPassword}
                className="pt-3 border-t border-[#F3E5D5] space-y-2.5 text-xs"
              >
                <p className="font-extrabold text-[#1F1D1B] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#C8430A]" />
                  Support Password Reset
                </p>
                <div className="flex gap-2">
                  <input
                    type="password"
                    minLength={6}
                    required
                    aria-label="Temporary new password for customer"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New password (min 6 chars)"
                    className="flex-1 rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
                  />
                  <button
                    type="submit"
                    disabled={resettingPwd}
                    className="rounded-xl border border-[#C8430A] text-[#C8430A] hover:bg-[#FEECE2] disabled:opacity-50 font-bold px-3.5 py-2 cursor-pointer"
                  >
                    {resettingPwd ? "Resetting..." : "Reset"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
