"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import { formatINR, normalizeIndianPhone } from "@/lib/utils";

export default function AdminCustomersPage() {
  const { customers, orders, enquiries } = useStore();
  const [search, setSearch] = useState("");
  const [consentFilter, setConsentFilter] = useState<"all" | "opted-in" | "unsubscribed">("all");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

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

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              Registered Customers ({customers.length})
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
              Buyer accounts, lifetime order spend, bulk enquiry history, and WhatsApp consent.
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
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white rounded-2xl border border-[#EEDCC9] p-5 overflow-x-auto">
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
                      onClick={() => setSelectedCustomerId(c.id)}
                      className={`cursor-pointer hover:bg-[#FFF7EE]/70 ${
                        selected?.id === c.id ? "bg-[#FFF7EE]" : ""
                      }`}
                    >
                      <td className="py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedCustomerId(c.id)}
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

          {selected && (
            <div className="lg:col-span-4 bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-4">
              <div>
                <h2 className="font-extrabold text-base text-[#1F1D1B]">{selected.name}</h2>
                <p className="text-xs text-[#5C554E]">
                  {selected.city} • Joined {selected.joinedDate}
                </p>
              </div>
              <div className="rounded-xl bg-[#FFF7EE] border border-[#F3E5D5] p-3.5 text-xs space-y-1">
                <p>
                  <strong>Email:</strong> {selected.email}
                </p>
                <p>
                  <strong>Phone:</strong> {selected.phone}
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
                      className="flex items-center justify-between border-b border-[#F3E5D5] pb-2"
                    >
                      <Link
                        href={`/orders/${ord.id}/invoice`}
                        className="font-bold text-[#C8430A] hover:underline"
                      >
                        {ord.id}
                      </Link>
                      <span className="font-bold">{formatINR(ord.total)}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
