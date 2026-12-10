"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, KeyRound, CheckCircle2 } from "lucide-react";
import { BrandLogo } from "@/components/FestiveArtwork";
import { useStore } from "@/context/StoreContext";

export default function ForgotPasswordPage() {
  const { showroom } = useStore();
  const [step, setStep] = useState<"request" | "verify" | "done">("request");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", identifier }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to find account");
        setLoading(false);
        return;
      }
      setDemoCode(data.demoCode ?? null);
      setStep("verify");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset", code, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to reset password");
        setLoading(false);
        return;
      }
      setStep("done");
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF7EE] flex flex-col">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header className="bg-white border-b border-[#EEDCC9] px-4 sm:px-8 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandLogo className="h-9 w-9" />
          <span className="font-extrabold text-sm text-[#1F1D1B]">{showroom.brandName}</span>
        </Link>
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C8430A] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center p-4 py-12 focus:outline-none">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#EEDCC9] shadow-sm p-8 space-y-5">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] px-3 py-1 text-[11px] font-bold">
              <KeyRound className="w-3.5 h-3.5" /> Password Recovery
            </span>
            <h1 className="text-xl font-extrabold text-[#1F1D1B]">Reset Your Password</h1>
            <p className="text-xs text-[#5C554E]">
              Enter your registered email or mobile number to verify and set a new password.
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2.5 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {step === "done" ? (
            <div className="rounded-2xl bg-[#DCFCE7] border border-[#BBF7D0] p-5 text-center space-y-3">
              <CheckCircle2 className="w-7 h-7 text-[#15803D] mx-auto" />
              <p className="text-sm font-bold text-[#15803D]">Password Updated</p>
              <p className="text-xs text-[#166534]">
                Your password has been reset. You can now sign in with your new credentials.
              </p>
              <Link
                href="/login"
                className="inline-block rounded-xl bg-[#15803D] text-white font-bold text-xs px-5 py-2.5"
              >
                Go to Sign In
              </Link>
            </div>
          ) : step === "verify" ? (
            <form onSubmit={handleResetPassword} className="space-y-4">
              {demoCode && (
                <div className="rounded-xl bg-[#FEF3C7] border border-[#FDE68A] px-3.5 py-2.5 text-xs text-[#92400E]">
                  Sandbox Verification Code: <strong className="font-extrabold">{demoCode}</strong>
                </div>
              )}
              <div>
                <label htmlFor="forgot-code" className="block text-xs font-bold mb-1">
                  6-Digit Verification Code
                </label>
                <input
                  id="forgot-code"
                  required
                  inputMode="numeric"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="forgot-new-password" className="block text-xs font-bold mb-1">
                  New Password
                </label>
                <input
                  id="forgot-new-password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs py-3.5 cursor-pointer"
              >
                {loading ? "UPDATING..." : "UPDATE PASSWORD"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRequestCode} className="space-y-4">
              <div>
                <label htmlFor="forgot-identifier" className="block text-xs font-bold mb-1">
                  Email or Mobile Number
                </label>
                <input
                  id="forgot-identifier"
                  required
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="you@example.com or +91 98765 43210"
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs py-3.5 cursor-pointer"
              >
                {loading ? "GENERATING CODE..." : "SEND RESET CODE"}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
