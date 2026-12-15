"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, Eye, EyeOff } from "lucide-react";
import { BrandLogo } from "@/components/FestiveArtwork";
import { useStore } from "@/context/StoreContext";

export default function AdminLoginPage() {
  const router = useRouter();
  const { showroom, refreshBootstrap, showToast, bootstrapped, adminLoggedIn } = useStore();
  const [showPass, setShowPass] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (bootstrapped && adminLoggedIn) {
      router.replace("/admin");
    }
  }, [bootstrapped, adminLoggedIn, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Invalid staff credentials");
        setLoading(false);
        return;
      }
      await refreshBootstrap();
      showToast("Signed in to Admin Console");
      router.push("/admin");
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
          <ArrowLeft className="w-3.5 h-3.5" /> Public Catalogue
        </Link>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 flex items-center justify-center p-4 py-12 focus:outline-none">
        <div className="w-full max-w-md bg-white rounded-3xl border border-[#EEDCC9] shadow-[0_8px_30px_rgba(31,29,27,0.06)] p-8 space-y-5">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEE2E2] text-[#991B1B] px-3 py-1 text-[11px] font-bold">
              <Lock className="w-3 h-3" /> Admin Control Portal
            </span>
            <h1 className="text-2xl font-extrabold text-[#1F1D1B]">Staff Sign In</h1>
            <p className="text-xs text-[#5C554E]">
              Manage storefront products, orders, bulk enquiries, and showroom compliance.
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2.5 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-bold mb-1">Staff Email</label>
              <input
                id="admin-email"
                required
                type="email"
                autoComplete="email"
                placeholder="admin@yourdomain.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-bold mb-1">Password</label>
              <div className="relative">
                <input
                  id="admin-password"
                  required
                  type={showPass ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs py-3.5 tracking-wide cursor-pointer"
            >
              {loading ? "VERIFYING..." : "SIGN IN TO ADMIN DASHBOARD"}
            </button>
          </form>

          <p className="text-[11px] text-center text-[#5C554E] pt-2 border-t border-[#F3E5D5]">
            Authorised {showroom.brandName} staff only. Public registration is disabled.
          </p>
        </div>
      </main>

      <footer className="py-4 text-center text-[11px] text-[#5C554E]">
        {showroom.brandName} Store &amp; Catalogue Administration
      </footer>
    </div>
  );
}
