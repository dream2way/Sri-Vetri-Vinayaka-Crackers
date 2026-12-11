"use client";

import React, { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import type { ShowroomConfig } from "@/store/useAppStore";

export default function AdminSettingsPage() {
  const { showroom, updateShowroom, showToast, adminEmail } = useStore();
  const [gwInfo, setGwInfo] = useState<{
    configured: boolean;
    demoAllowed?: boolean;
    mode: string;
  }>({
    configured: false,
    demoAllowed: false,
    mode: "DEMO",
  });
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/payments/create-order")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setGwInfo({
            configured: Boolean(d.configured),
            demoAllowed: Boolean(d.demoAllowed),
            mode: d.mode,
          });
        }
      })
      .catch(() => {});
  }, []);

  const [draft, setDraft] = useState<Partial<ShowroomConfig>>({});
  const brandName = draft.brandName ?? showroom.brandName;
  const shortName = draft.shortName ?? showroom.shortName;
  const phone = draft.phone ?? showroom.phone;
  const whatsappNumber = draft.whatsappNumber ?? showroom.whatsappNumber;
  const email = draft.email ?? showroom.email;
  const hours = draft.hours ?? showroom.hours;
  const gstin = draft.gstin ?? showroom.gstin;
  const pesoLicense = draft.pesoLicense ?? showroom.pesoLicense;
  const address = draft.address ?? showroom.address;
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    setSaving(true);
    const res = await updateShowroom({
      brandName: brandName.trim(),
      shortName: shortName.trim(),
      phone: phone.trim(),
      whatsappNumber: whatsappNumber.trim(),
      email: email.trim(),
      hours: hours.trim(),
      gstin: gstin.trim(),
      pesoLicense: pesoLicense.trim(),
      address: address.trim(),
    });
    setSaving(false);
    if (res.ok) {
      setDraft({});
    } else {
      setSaveError(res.error || "Failed to save showroom settings.");
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError(null);
    if (newPassword.length < 8) {
      setPwdError("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwdError("New password and confirmation do not match.");
      return;
    }
    setPwdSaving(true);
    try {
      const res = await fetch("/api/auth/admin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPwdError(data.error || "Could not update password.");
      } else {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        showToast("Admin password updated");
      }
    } catch {
      setPwdError("Network error while updating password.");
    } finally {
      setPwdSaving(false);
    }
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
          {saveError && (
            <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2 text-xs font-bold">
              {saveError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="set-brand" className="block text-xs font-bold mb-1">
                Brand Name
              </label>
              <input
                id="set-brand"
                required
                value={brandName}
                onChange={(e) => setDraft((d) => ({ ...d, brandName: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-short-name" className="block text-xs font-bold mb-1">
                Short / Display Name
              </label>
              <input
                id="set-short-name"
                required
                value={shortName}
                onChange={(e) => setDraft((d) => ({ ...d, shortName: e.target.value }))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="set-phone" className="block text-xs font-bold mb-1">
                Helpline Phone
              </label>
              <input
                id="set-phone"
                required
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
                required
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
              {gwInfo.configured
                ? `Active (${gwInfo.mode})`
                : gwInfo.demoAllowed
                  ? "Demo Sandbox Mode"
                  : "Gateway Not Configured (COD Only)"}
            </span>
          </div>
          <p className="text-xs text-[#5C554E] leading-relaxed">
            Set <code className="font-semibold text-[#1F1D1B]">RAZORPAY_KEY_ID</code>,{" "}
            <code className="font-semibold text-[#1F1D1B]">RAZORPAY_KEY_SECRET</code>, and{" "}
            <code className="font-semibold text-[#1F1D1B]">RAZORPAY_WEBHOOK_SECRET</code> in
            Firebase App Hosting Secret Manager and uncomment them in{" "}
            <code className="font-semibold text-[#1F1D1B]">apphosting.yaml</code> to enable live
            Razorpay UPI &amp; Card Checkout. Webhook endpoint:{" "}
            <code className="font-semibold text-[#C8430A]">/api/payments/webhook</code>.
          </p>
        </div>

        <form
          onSubmit={handlePasswordChange}
          className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4"
        >
          <div>
            <h2 className="font-extrabold text-base text-[#1F1D1B]">Change Admin Password</h2>
            <p className="text-xs text-[#5C554E] mt-0.5">
              Update your Admin Console sign-in password stored in Cloud Firestore.
            </p>
          </div>
          {pwdError && (
            <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2 text-xs font-bold">
              {pwdError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="admin-cur-pwd" className="block text-xs font-bold mb-1">
                Current Password
              </label>
              <input
                id="admin-cur-pwd"
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-new-pwd" className="block text-xs font-bold mb-1">
                New Password
              </label>
              <input
                id="admin-new-pwd"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="admin-confirm-pwd" className="block text-xs font-bold mb-1">
                Confirm New Password
              </label>
              <input
                id="admin-confirm-pwd"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={pwdSaving}
            className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 cursor-pointer"
          >
            {pwdSaving ? "Updating Password..." : "Update Admin Password"}
          </button>
        </form>

        <div className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-3">
          <h2 className="font-extrabold text-base text-[#1F1D1B]">Authorized Admin Session</h2>
          <div className="divide-y divide-[#F3E5D5] text-xs">
            <div className="py-3 flex items-center justify-between">
              <div>
                <p className="font-bold text-[#1F1D1B]">{showroom.shortName} Administrator</p>
                <p className="text-[#5C554E]">
                  {adminEmail || "admin@srivetrivinayakacrackers.in"}
                </p>
              </div>
              <span className="rounded-full bg-[#FEECE2] text-[#C8430A] px-3 py-1 font-bold">
                Owner / Admin
              </span>
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
