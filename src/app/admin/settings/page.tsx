"use client";

import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import type { ShowroomConfig } from "@/store/useAppStore";

export default function AdminSettingsPage() {
  const { showroom, updateShowroom } = useStore();
  const [gwInfo, setGwInfo] = useState<{ configured: boolean; mode: string }>({
    configured: false,
    mode: "DEMO",
  });

  useEffect(() => {
    fetch("/api/payments/create-order")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setGwInfo({ configured: Boolean(d.configured), mode: d.mode });
      })
      .catch(() => {});
  }, []);

  const [draft, setDraft] = useState<Partial<ShowroomConfig>>({});
  const brandName = draft.brandName ?? showroom.brandName;
  const phone = draft.phone ?? showroom.phone;
  const whatsappNumber = draft.whatsappNumber ?? showroom.whatsappNumber;
  const email = draft.email ?? showroom.email;
  const hours = draft.hours ?? showroom.hours;
  const gstin = draft.gstin ?? showroom.gstin;
  const pesoLicense = draft.pesoLicense ?? showroom.pesoLicense;
  const address = draft.address ?? showroom.address;
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await updateShowroom({
      brandName,
      phone,
      whatsappNumber,
      email,
      hours,
      gstin,
      pesoLicense,
      address,
    });
    setSaving(false);
    if (res.ok) setDraft({});
  };

  return (
    <AdminShell>
      <div className="space-y-6 max-w-4xl">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
            Site Settings &amp; Staff Roles
          </h1>
          <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
            Changes saved here update the public storefront header, footer, WhatsApp links, and
            GST invoices immediately.
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4"
        >
          <h2 className="font-extrabold text-base text-[#1F1D1B]">Showroom &amp; Tax Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-brand" className="block text-xs font-bold mb-1">
                Brand Name
              </label>
              <input
                id="set-brand"
                value={brandName}
                onChange={(e) => setDraft((d) => ({ ...d, brandName: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-phone" className="block text-xs font-bold mb-1">
                Helpline Phone
              </label>
              <input
                id="set-phone"
                value={phone}
                onChange={(e) => setDraft((d) => ({ ...d, phone: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-wa" className="block text-xs font-bold mb-1">
                WhatsApp Number (Digits with Country Code)
              </label>
              <input
                id="set-wa"
                value={whatsappNumber}
                onChange={(e) => setDraft((d) => ({ ...d, whatsappNumber: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-email" className="block text-xs font-bold mb-1">
                Showroom Email
              </label>
              <input
                id="set-email"
                value={email}
                onChange={(e) => setDraft((d) => ({ ...d, email: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-hours" className="block text-xs font-bold mb-1">
                Opening Hours
              </label>
              <input
                id="set-hours"
                value={hours}
                onChange={(e) => setDraft((d) => ({ ...d, hours: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-gstin" className="block text-xs font-bold mb-1">
                GSTIN
              </label>
              <input
                id="set-gstin"
                value={gstin}
                onChange={(e) => setDraft((d) => ({ ...d, gstin: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-peso" className="block text-xs font-bold mb-1">
                PESO Dealer License
              </label>
              <input
                id="set-peso"
                value={pesoLicense}
                onChange={(e) => setDraft((d) => ({ ...d, pesoLicense: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-addr" className="block text-xs font-bold mb-1">
                Showroom Address
              </label>
              <input
                id="set-addr"
                value={address}
                onChange={(e) => setDraft((d) => ({ ...d, address: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 cursor-pointer"
          >
            {saving ? "Saving..." : "Save Showroom Settings"}
          </button>
        </form>

        <div className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-extrabold text-base text-[#1F1D1B]">
              Razorpay / UPI Payment Gateway
            </h2>
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                gwInfo.configured
                  ? "bg-[#DCFCE7] text-[#15803D]"
                  : "bg-[#FEF3C7] text-[#92400E]"
              }`}
            >
              {gwInfo.configured ? `Active (${gwInfo.mode})` : "Demo Sandbox Mode"}
            </span>
          </div>
          <p className="text-xs text-[#5C554E] leading-relaxed">
            Set <code className="font-semibold text-[#1F1D1B]">RAZORPAY_KEY_ID</code>,{" "}
            <code className="font-semibold text-[#1F1D1B]">RAZORPAY_KEY_SECRET</code>, and{" "}
            <code className="font-semibold text-[#1F1D1B]">RAZORPAY_WEBHOOK_SECRET</code> in{" "}
            <code className="font-semibold text-[#1F1D1B]">.env</code> to enable live Razorpay UPI
            &amp; Card Checkout. Webhook endpoint:{" "}
            <code className="font-semibold text-[#C8430A]">/api/payments/webhook</code>.
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-3">
          <h2 className="font-extrabold text-base text-[#1F1D1B]">Authorized Staff Accounts</h2>
          <div className="divide-y divide-[#F3E5D5] text-xs">
            {[
              {
                name: "Vetriivelan S.",
                email: "admin@srivetrivinayakacrackers.in",
                role: "Owner / Admin",
              },
              {
                name: "Muthukumar R.",
                email: "dispatch@srivetrivinayakacrackers.in",
                role: "Dispatch Manager",
              },
              {
                name: "Kavitha P.",
                email: "support@srivetrivinayakacrackers.in",
                role: "Enquiry Desk",
              },
            ].map((staff) => (
              <div key={staff.email} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-bold text-[#1F1D1B]">{staff.name}</p>
                  <p className="text-[#5C554E]">{staff.email}</p>
                </div>
                <span className="rounded-full bg-[#FEECE2] text-[#C8430A] px-3 py-1 font-bold">
                  {staff.role}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
