"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, UserRound } from "lucide-react";
import { BrandLogo } from "@/components/FestiveArtwork";
import { useStore } from "@/context/StoreContext";

export function CustomerAuthCard({
  defaultTab = "signin",
}: {
  defaultTab?: "signin" | "register";
}) {
  const router = useRouter();
  const { showroom, savedLists, customerLoggedIn, refreshBootstrap, showToast } = useStore();
  const [tab, setTab] = useState<"signin" | "register">(defaultTab);
  const [showPass, setShowPass] = useState(false);

  const [fullName, setFullName] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [emailOrPhone, setEmailOrPhone] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const identifierLooksLikePhone = /^\+?\d[\d\s-]{6,}$/.test(emailOrPhone.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/customer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: tab === "register" ? "register" : "signin",
          identifier: emailOrPhone,
          password,
          rememberMe,
          name: fullName,
          city,
          phone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Sign in failed");
        setLoading(false);
        return;
      }
      if (!customerLoggedIn && savedLists.length > 0) {
        for (const list of savedLists) {
          if (list.productIds.length === 0) continue;
          await fetch("/api/account", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "save_list",
              name: list.name,
              productIds: list.productIds,
            }),
          }).catch(() => {});
        }
      }
      await refreshBootstrap();
      showToast("Signed in to Customer Portal");
      router.push("/account");
    } catch {
      setErrorMsg("Network error. Please try again.");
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
          href="/shop"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C8430A] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Catalogue
        </Link>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center p-4 py-12 focus:outline-none">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#EEDCC9] shadow-[0_8px_30px_rgba(31,29,27,0.06)] p-7 sm:p-8 space-y-5">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] px-3 py-1 text-[11px] font-bold">
              <UserRound className="w-3.5 h-3.5" /> Customer Account Panel
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#1F1D1B] leading-tight">
              Welcome to {showroom.brandName}
            </h1>
            <p className="text-xs text-[#5C554E]">
              Track your Diwali orders, GST invoices, saved lists, and showroom enquiries.
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-[#FDF4EA] p-1 border border-[#F3E5D5]">
            <button
              type="button"
              onClick={() => {
                setTab("signin");
                setErrorMsg(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                tab === "signin" ? "bg-white text-[#C8430A] shadow-xs" : "text-[#5C554E]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("register");
                setErrorMsg(null);
              }}
              className={`rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                tab === "register" ? "bg-white text-[#C8430A] shadow-xs" : "text-[#5C554E]"
              }`}
            >
              Register
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2.5 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === "register" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="auth-fullname" className="block text-xs font-bold mb-1">Full Name</label>
                  <input
                    id="auth-fullname"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Karthik Subramanian"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="auth-city" className="block text-xs font-bold mb-1">City</label>
                  <input
                    id="auth-city"
                    required
                    autoComplete="address-level2"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Madurai"
                    className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-identifier" className="block text-xs font-bold mb-1">Email or Mobile Number</label>
              <input
                id="auth-identifier"
                required
                autoComplete="username"
                value={emailOrPhone}
                onChange={(e) => setEmailOrPhone(e.target.value)}
                placeholder="you@example.com or +91 98765 43210"
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
              />
            </div>

            {tab === "register" && !identifierLooksLikePhone && (
              <div>
                <label htmlFor="auth-phone" className="block text-xs font-bold mb-1">
                  Mobile / WhatsApp Number (for order updates)
                </label>
                <input
                  id="auth-phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-password" className="block text-xs font-bold mb-1">Password</label>
              <div className="relative">
                <input
                  id="auth-password"
                  required
                  type={showPass ? "text" : "password"}
                  autoComplete={tab === "register" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 pr-10 text-sm"
                />
                <button
                  type="button"
                  aria-label={showPass ? "Hide password" : "Show password"}
                  aria-pressed={showPass}
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#5C554E]"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {tab === "signin" && (
              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 text-[#5C554E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="accent-[#C8430A]"
                  />
                  <span>Remember me</span>
                </label>
                <Link
                  href="/forgot-password"
                  className="font-bold text-[#C8430A] hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs py-3.5 tracking-wide cursor-pointer"
            >
              {loading
                ? "PLEASE WAIT..."
                : tab === "signin"
                  ? "SIGN IN TO ACCOUNT"
                  : "CREATE CUSTOMER ACCOUNT"}
            </button>
          </form>

          <p className="text-[11px] text-center text-[#5C554E] pt-2 border-t border-[#F3E5D5]">
            Secure customer access for {showroom.brandName} orders &amp; enquiries.
          </p>
        </div>
      </main>
    </div>
  );
}
