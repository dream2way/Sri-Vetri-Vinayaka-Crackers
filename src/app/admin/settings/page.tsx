"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Shield, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { useStore } from "@/context/StoreContext";
import type { ShowroomConfig } from "@/store/useAppStore";

interface StaffMember {
  id: string;
  name: string;
  email: string;
  phone: string;
  staffRole: "Owner" | "Manager" | "Dispatch Desk" | "Support Staff";
  active: boolean;
  joinedDate: string;
}

const STAFF_ROLES: StaffMember["staffRole"][] = [
  "Owner",
  "Manager",
  "Dispatch Desk",
  "Support Staff",
];

export default function AdminSettingsPage() {
  const { showroom, updateShowroom, showToast, adminEmail, adminRole } = useStore();
  const [gwInfo, setGwInfo] = useState<{
    configured: boolean;
    demoAllowed?: boolean;
    mode: string;
  }>({
    configured: false,
    demoAllowed: false,
    mode: "DEMO",
  });

  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);
  const [pwdError, setPwdError] = useState<string | null>(null);

  // Staff & roles state
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [newStaffName, setNewStaffName] = useState("");
  const [newStaffEmail, setNewStaffEmail] = useState("");
  const [newStaffPhone, setNewStaffPhone] = useState("");
  const [newStaffRole, setNewStaffRole] = useState<StaffMember["staffRole"]>("Manager");
  const [newStaffPwd, setNewStaffPwd] = useState("");
  const [addingStaff, setAddingStaff] = useState(false);
  const [busyStaffId, setBusyStaffId] = useState<string | null>(null);
  const [resetStaffId, setResetStaffId] = useState<string | null>(null);
  const [resetStaffPwd, setResetStaffPwd] = useState("");

  const loadStaff = useCallback(async () => {
    setStaffLoading(true);
    try {
      const res = await fetch("/api/admin/staff", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.staff)) {
        setStaff(data.staff);
      }
    } catch {
      // ignore
    } finally {
      setStaffLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/payments/create-order")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && active) {
          setGwInfo({
            configured: Boolean(d.configured),
            demoAllowed: Boolean(d.demoAllowed),
            mode: d.mode,
          });
        }
      })
      .catch(() => {});
    fetch("/api/admin/staff", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && Array.isArray(data.staff)) {
          setStaff(data.staff);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setStaffLoading(false);
      });
    return () => {
      active = false;
    };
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

  const minParcelOrder = draft.minParcelOrder ?? showroom.minParcelOrder;
  const freeShippingThreshold =
    draft.freeShippingThreshold ?? showroom.freeShippingThreshold;
  const gstRatePercent = draft.gstRatePercent ?? showroom.gstRatePercent;
  const tnShippingFee = draft.tnShippingFee ?? showroom.tnShippingFee;
  const southIndiaShippingFee =
    draft.southIndiaShippingFee ?? showroom.southIndiaShippingFee;

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [savingRules, setSavingRules] = useState(false);
  const [rulesError, setRulesError] = useState<string | null>(null);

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

  const handleSaveRules = async (e: React.FormEvent) => {
    e.preventDefault();
    setRulesError(null);
    setSavingRules(true);
    const res = await updateShowroom({
      minParcelOrder,
      freeShippingThreshold,
      gstRatePercent,
      tnShippingFee,
      southIndiaShippingFee,
    });
    setSavingRules(false);
    if (res.ok) {
      setDraft((d) => {
        const next = { ...d };
        delete next.minParcelOrder;
        delete next.freeShippingThreshold;
        delete next.gstRatePercent;
        delete next.tnShippingFee;
        delete next.southIndiaShippingFee;
        return next;
      });
    } else {
      setRulesError(res.error || "Failed to save delivery & tax rules.");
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

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffError(null);
    setAddingStaff(true);
    try {
      const res = await fetch("/api/admin/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newStaffName.trim(),
          email: newStaffEmail.trim(),
          phone: newStaffPhone.trim(),
          staffRole: newStaffRole,
          password: newStaffPwd,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStaffError(data.error || "Failed to create staff account.");
        return;
      }
      setNewStaffName("");
      setNewStaffEmail("");
      setNewStaffPhone("");
      setNewStaffPwd("");
      setNewStaffRole("Manager");
      await loadStaff();
      showToast("Staff account added");
    } catch {
      setStaffError("Network error while adding staff account.");
    } finally {
      setAddingStaff(false);
    }
  };

  const handleUpdateStaff = async (
    id: string,
    patch: { staffRole?: StaffMember["staffRole"]; active?: boolean }
  ) => {
    setStaffError(null);
    setBusyStaffId(id);
    try {
      const res = await fetch("/api/admin/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStaffError(data.error || "Failed to update staff account.");
        return;
      }
      await loadStaff();
      showToast("Staff role updated");
    } catch {
      setStaffError("Network error while updating staff account.");
    } finally {
      setBusyStaffId(null);
    }
  };

  const handleDeleteStaff = async (member: StaffMember) => {
    if (!window.confirm(`Remove staff account "${member.name}" (${member.email})?`)) {
      return;
    }
    setStaffError(null);
    setBusyStaffId(member.id);
    try {
      const res = await fetch(`/api/admin/staff?id=${encodeURIComponent(member.id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStaffError(data.error || "Failed to remove staff account.");
        return;
      }
      await loadStaff();
      showToast(`Removed ${member.name}`);
    } catch {
      setStaffError("Network error while removing staff account.");
    } finally {
      setBusyStaffId(null);
    }
  };

  const handleResetStaffPassword = async (member: StaffMember) => {
    if (resetStaffPwd.length < 8) {
      setStaffError("Staff password must be at least 8 characters.");
      return;
    }
    setStaffError(null);
    setBusyStaffId(member.id);
    try {
      const res = await fetch("/api/admin/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: member.id, newPassword: resetStaffPwd }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStaffError(data.error || "Failed to reset staff password.");
        return;
      }
      setResetStaffId(null);
      setResetStaffPwd("");
      showToast(`Reset password for ${member.name}`);
    } catch {
      setStaffError("Network error while resetting staff password.");
    } finally {
      setBusyStaffId(null);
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
            Configure showroom compliance, shipping &amp; GST checkout rules, staff role access, and
            payment gateway status.
          </p>
        </div>

        <form
          onSubmit={handleSave}
          className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4"
        >
          <h2 className="font-extrabold text-base text-[#1F1D1B]">Showroom &amp; Tax Details</h2>
          {saveError && (
            <div role="alert" className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2 text-xs font-bold">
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
                type="email"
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
            <div className="sm:col-span-2">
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

        <form
          onSubmit={handleSaveRules}
          className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4"
        >
          <div>
            <h2 className="font-extrabold text-base text-[#1F1D1B]">
              Parcel Shipping, GST &amp; Order Rules
            </h2>
            <p className="text-xs text-[#5C554E] mt-0.5">
              Applied dynamically during checkout calculation and server-side order pricing.
            </p>
          </div>
          {rulesError && (
            <div role="alert" className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2 text-xs font-bold">
              {rulesError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="rule-min-parcel" className="block text-xs font-bold mb-1">
                Min Parcel Order (₹)
              </label>
              <input
                id="rule-min-parcel"
                type="number"
                min={0}
                value={minParcelOrder}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, minParcelOrder: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="rule-free-ship" className="block text-xs font-bold mb-1">
                Free Shipping Threshold (₹)
              </label>
              <input
                id="rule-free-ship"
                type="number"
                min={0}
                value={freeShippingThreshold}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, freeShippingThreshold: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="rule-gst" className="block text-xs font-bold mb-1">
                GST Rate (%)
              </label>
              <input
                id="rule-gst"
                type="number"
                min={0}
                max={28}
                value={gstRatePercent}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, gstRatePercent: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="rule-tn-fee" className="block text-xs font-bold mb-1">
                TN / Puducherry Parcel Fee (₹)
              </label>
              <input
                id="rule-tn-fee"
                type="number"
                min={0}
                value={tnShippingFee}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, tnShippingFee: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="rule-south-fee" className="block text-xs font-bold mb-1">
                South India Parcel Fee (₹)
              </label>
              <input
                id="rule-south-fee"
                type="number"
                min={0}
                value={southIndiaShippingFee}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, southIndiaShippingFee: Number(e.target.value) }))
                }
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={savingRules}
            className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 cursor-pointer"
          >
            {savingRules ? "Saving Rules..." : "Save Checkout Rules"}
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
            <h2 className="font-extrabold text-base text-[#1F1D1B]">Change Your Admin Password</h2>
            <p className="text-xs text-[#5C554E] mt-0.5">
              Update your personal Admin Console sign-in password stored in Cloud Firestore.
            </p>
          </div>
          {pwdError && (
            <div role="alert" className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2 text-xs font-bold">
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

        {/* Staff Accounts & Role Management */}
        <div className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-extrabold text-base text-[#1F1D1B] flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#C8430A]" />
                Staff Accounts &amp; Roles ({staff.length})
              </h2>
              <p className="text-xs text-[#5C554E] mt-0.5">
                Signed in as <strong>{adminEmail}</strong> ({adminRole || "Owner"}). Manage staff
                access below.
              </p>
            </div>
          </div>

          {staffError && (
            <div role="alert" className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2 text-xs font-bold">
              {staffError}
            </div>
          )}

          {staffLoading ? (
            <p className="text-xs text-[#5C554E]">Loading staff directory...</p>
          ) : staff.length === 0 ? (
            <p className="text-xs text-[#5C554E]">
              Staff directory &amp; role management is restricted to Owner / Manager accounts.
            </p>
          ) : (
            <div className="divide-y divide-[#F3E5D5] text-xs">
              {staff.map((member) => {
                const isSelf = member.email.toLowerCase() === adminEmail.toLowerCase();
                const busy = busyStaffId === member.id;
                return (
                  <div
                    key={member.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-bold text-[#1F1D1B]">
                        {member.name}{" "}
                        {isSelf && (
                          <span className="ml-1 rounded-full bg-[#FEECE2] text-[#C8430A] px-2 py-0.5 text-[10px]">
                            You
                          </span>
                        )}
                      </p>
                      <p className="text-[#5C554E]">
                        {member.email}
                        {member.phone ? ` • ${member.phone}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={`Role for ${member.name}`}
                        disabled={busy}
                        value={member.staffRole}
                        onChange={(e) =>
                          void handleUpdateStaff(member.id, {
                            staffRole: e.target.value as StaffMember["staffRole"],
                          })
                        }
                        className="rounded-lg border border-[#EEDCC9] bg-[#FFF7EE] px-2.5 py-1.5 font-semibold"
                      >
                        {STAFF_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={busy || isSelf}
                        onClick={() =>
                          void handleUpdateStaff(member.id, { active: !member.active })
                        }
                        className={`rounded-full px-2.5 py-1 font-bold cursor-pointer disabled:opacity-50 ${
                          member.active
                            ? "bg-[#DCFCE7] text-[#15803D]"
                            : "bg-[#FEE2E2] text-[#991B1B]"
                        }`}
                      >
                        {member.active ? "Active" : "Disabled"}
                      </button>

                      {!isSelf && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setResetStaffId((cur) => (cur === member.id ? null : member.id));
                              setResetStaffPwd("");
                            }}
                            className="rounded-lg border border-[#EEDCC9] bg-white hover:border-[#C8430A] px-2.5 py-1 font-bold text-[#1F1D1B] cursor-pointer disabled:opacity-50"
                          >
                            Reset Password
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            aria-label={`Remove staff ${member.name}`}
                            onClick={() => void handleDeleteStaff(member)}
                            className="text-[#8C8278] hover:text-[#991B1B] cursor-pointer p-1 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                    {!isSelf && resetStaffId === member.id && (
                      <div className="w-full pt-2 flex flex-wrap items-center gap-2">
                        <input
                          type="password"
                          minLength={8}
                          aria-label={`New password for ${member.name}`}
                          value={resetStaffPwd}
                          onChange={(e) => setResetStaffPwd(e.target.value)}
                          placeholder="New temporary password (8+ chars)"
                          className="flex-1 min-w-[200px] rounded-lg border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-1.5"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleResetStaffPassword(member)}
                          className="rounded-lg bg-[#C8430A] text-white px-3 py-1.5 font-bold cursor-pointer disabled:opacity-50"
                        >
                          Save Password
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetStaffId(null);
                            setResetStaffPwd("");
                          }}
                          className="text-[#5C554E] hover:underline font-semibold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <form
            onSubmit={handleAddStaff}
            className="pt-4 border-t border-[#F3E5D5] space-y-3"
          >
            <h3 className="text-xs font-extrabold text-[#1F1D1B]">Add Staff Member</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
              <input
                required
                aria-label="New staff name"
                value={newStaffName}
                onChange={(e) => setNewStaffName(e.target.value)}
                placeholder="Full Name"
                className="rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
              />
              <input
                required
                type="email"
                aria-label="New staff email"
                value={newStaffEmail}
                onChange={(e) => setNewStaffEmail(e.target.value)}
                placeholder="staff@domain.com"
                className="rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
              />
              <input
                aria-label="New staff phone"
                value={newStaffPhone}
                onChange={(e) => setNewStaffPhone(e.target.value)}
                placeholder="Phone (optional)"
                className="rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
              />
              <select
                aria-label="New staff role"
                value={newStaffRole}
                onChange={(e) =>
                  setNewStaffRole(e.target.value as StaffMember["staffRole"])
                }
                className="rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 font-semibold"
              >
                {STAFF_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
              <input
                required
                type="password"
                minLength={8}
                aria-label="New staff temporary password"
                value={newStaffPwd}
                onChange={(e) => setNewStaffPwd(e.target.value)}
                placeholder="Password (8+ chars)"
                className="rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2"
              />
            </div>
            <button
              type="submit"
              disabled={addingStaff}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs px-4 py-2.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {addingStaff ? "Adding Staff..." : "Add Staff Account"}
            </button>
          </form>
        </div>
      </div>
    </AdminShell>
  );
}
