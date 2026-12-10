"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Search,
  User,
  ShoppingBag,
  ClipboardList,
  Menu,
  X,
  ArrowRight,
} from "lucide-react";
import { BrandLogo, ProductMedia } from "@/components/FestiveArtwork";
import { useStore } from "@/context/StoreContext";
import { formatINR } from "@/lib/utils";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/shop", label: "Shop" },
  { href: "/categories", label: "Categories" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

export function Navbar() {
  const pathname = usePathname();
  const { cartCount, enquiryIds, setCartOpen, searchOpen, setSearchOpen, products, showroom } =
    useStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState("");

  const searchQuery = query.trim().toLowerCase();
  const searchResults = searchQuery
    ? products
        .filter(
          (p) =>
            p.status === "Published" &&
            (p.name.toLowerCase().includes(searchQuery) ||
              p.sku.toLowerCase().includes(searchQuery) ||
              p.categoryName.toLowerCase().includes(searchQuery))
        )
        .slice(0, 6)
    : products.filter((p) => p.status === "Published" && p.featured).slice(0, 4);

  return (
    <>
      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#EEDCC9] no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-3">
          {/* Mobile Menu Toggle + Brand */}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="lg:hidden inline-flex items-center justify-center h-9 w-9 rounded-xl border border-[#EEDCC9] text-[#1F1D1B] hover:bg-[#FFF7EE]"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link href="/" className="flex items-center gap-2.5 group">
              <BrandLogo className="h-9 w-9 sm:h-10 sm:w-10 shrink-0 transition-transform group-hover:scale-105" />
              <div className="leading-tight">
                <span className="block font-extrabold tracking-tight text-xs sm:text-[15px] text-[#1F1D1B]">
                  {showroom.brandName.split(" ")[0] || showroom.brandName}
                </span>
                <span className="block font-bold tracking-wider text-[10px] sm:text-[11px] text-[#C8430A]">
                  {showroom.brandName.split(" ").slice(1).join(" ") || "FIREWORKS"}
                </span>
              </div>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
            {NAV_LINKS.map((link) => {
              const active =
                link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-medium transition-colors py-1 border-b-2 ${
                    active
                      ? "text-[#C8430A] border-[#C8430A] font-semibold"
                      : "text-[#1F1D1B] border-transparent hover:text-[#C8430A]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products"
              className="h-9 w-9 rounded-full border border-[#EEDCC9] flex items-center justify-center text-[#1F1D1B] hover:border-[#C8430A] hover:text-[#C8430A] transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <Link
              href="/account"
              aria-label="Customer account"
              className="h-9 w-9 rounded-full border border-[#EEDCC9] flex items-center justify-center text-[#1F1D1B] hover:border-[#C8430A] hover:text-[#C8430A] transition-colors"
            >
              <User className="w-4 h-4" />
            </Link>

            <Link
              href="/enquiry"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-white hover:border-[#C8430A] px-3 py-1.5 text-xs font-semibold text-[#1F1D1B] transition-colors"
            >
              <ClipboardList className="w-4 h-4 text-[#C8430A]" />
              <span>Enquiry</span>
              <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full bg-[#C8430A] text-white text-[11px] font-bold">
                {enquiryIds.length}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open cart (${cartCount} items)`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Cart</span>
              <span className="inline-flex items-center justify-center h-5 min-w-5 px-1.5 rounded-full bg-white text-[#C8430A] text-[11px] font-extrabold">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px]" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 w-72 bg-[#FFF7EE] border-r border-[#EEDCC9] p-5 flex flex-col justify-between shadow-2xl focus:outline-none">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-[#EEDCC9]">
                <div className="flex items-center gap-2">
                  <BrandLogo className="h-8 w-8" />
                  <span className="font-extrabold text-xs text-[#1F1D1B]">
                    {showroom.brandName}
                  </span>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Close menu"
                    className="h-8 w-8 rounded-lg border border-[#EEDCC9] bg-white flex items-center justify-center text-[#5C554E]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </Dialog.Close>
              </div>
              <Dialog.Title className="sr-only">Navigation Menu</Dialog.Title>

              <nav aria-label="Mobile navigation" className="mt-5 flex flex-col gap-1.5">
                {NAV_LINKS.map((link) => {
                  const active =
                    link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className={`px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                        active
                          ? "bg-[#FEECE2] text-[#C8430A]"
                          : "text-[#1F1D1B] hover:bg-white"
                      }`}
                    >
                      {link.label}
                    </Link>
                  );
                })}
                <Link
                  href="/enquiry"
                  onClick={() => setMobileOpen(false)}
                  className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#1F1D1B] hover:bg-white flex items-center justify-between"
                >
                  <span>Bulk Enquiry List</span>
                  <span className="rounded-full bg-[#C8430A] text-white text-xs px-2 py-0.5">
                    {enquiryIds.length}
                  </span>
                </Link>
                <Link
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#1F1D1B] hover:bg-white"
                >
                  Customer Account
                </Link>
                <Link
                  href="/admin/login"
                  onClick={() => setMobileOpen(false)}
                  className="px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#5C554E] hover:bg-white"
                >
                  Staff Admin Portal
                </Link>
              </nav>
            </div>

            <div className="rounded-2xl bg-white border border-[#EEDCC9] p-3.5 text-xs text-[#5C554E]">
              <p className="font-bold text-[#1F1D1B]">Sivakasi Showroom</p>
              <p className="mt-1">{showroom.address}</p>
              <p className="mt-1 font-semibold text-[#C8430A]">{showroom.phone}</p>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Global Search Modal */}
      <Dialog.Root open={searchOpen} onOpenChange={setSearchOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs" />
          <Dialog.Content className="fixed top-20 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-xl bg-white rounded-2xl border border-[#EEDCC9] shadow-2xl p-4 sm:p-5 focus:outline-none">
            <div className="flex items-center justify-between mb-3">
              <Dialog.Title className="text-sm font-bold text-[#1F1D1B]">
                Search Crackers, SKUs &amp; Categories
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close search"
                  className="h-7 w-7 rounded-lg border border-[#EEDCC9] flex items-center justify-center text-[#5C554E]"
                >
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-[#8C8278] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <label htmlFor="global-search-input" className="sr-only">
                Search crackers, SKUs, and categories
              </label>
              <input
                id="global-search-input"
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search e.g. Sparklers, SVV-SPK-030, Gift Box..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] pl-10 pr-4 py-2.5 text-sm text-[#1F1D1B] placeholder:text-[#8C8278] focus:outline-none focus:border-[#C8430A]"
              />
            </div>

            <div className="mt-4 space-y-2 max-h-80 overflow-y-auto">
              {searchResults.length === 0 ? (
                <p className="text-sm text-[#5C554E] py-6 text-center">
                  No crackers matched &ldquo;{query}&rdquo;. Try browsing all categories.
                </p>
              ) : (
                searchResults.map((p) => (
                  <Link
                    key={p.id}
                    href={`/products/${p.slug}`}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center gap-3 p-2 rounded-xl hover:bg-[#FFF7EE] border border-transparent hover:border-[#EEDCC9] transition-colors"
                  >
                    <div className="h-12 w-12 rounded-lg overflow-hidden shrink-0 border border-[#EEDCC9]">
                      <ProductMedia product={p} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-[#1F1D1B] truncate">{p.name}</p>
                      <p className="text-xs text-[#5C554E]">
                        {p.sku} • {p.categoryName}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-extrabold text-[#C8430A]">
                        {formatINR(p.price)}
                      </p>
                    </div>
                  </Link>
                ))
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-[#F3E5D5] flex justify-between items-center text-xs">
              <span className="text-[#5C554E]">100% Sivakasi Factory Direct</span>
              <Link
                href="/shop"
                onClick={() => setSearchOpen(false)}
                className="inline-flex items-center gap-1 font-semibold text-[#C8430A] hover:underline"
              >
                Browse Full Shop <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
