"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  ShoppingCart,
  Box,
  Inbox,
  Users,
  Layers,
  Tag,
  Settings,
  ExternalLink,
  LogOut,
  Lock,
  Images,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { BrandLogo } from "@/components/FestiveArtwork";
import { useStore } from "@/context/StoreContext";

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: BarChart3 },
  { href: "/admin/categories", label: "Category Management", icon: Layers },
  {
    href: "/admin/products",
    label: "Product Management",
    icon: Box,
    children: [
      { href: "/admin/products", label: "Product List" },
      { href: "/admin/products/new", label: "New Product" },
    ],
  },
  { href: "/admin/orders", label: "Order Management", icon: ShoppingCart },
  { href: "/admin/sliders", label: "Store Sliders", icon: Images },
  { href: "/admin/enquiries", label: "Enquiries", icon: Inbox },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/coupons", label: "Coupons & Offers", icon: Tag },
  { href: "/admin/settings", label: "Site & Roles", icon: Settings },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { toastMessage, showroom, logoutAdmin, bootstrapped, adminLoggedIn, adminRole } = useStore();
  const [productsMenuOpen, setProductsMenuOpen] = React.useState(true);

  if (!bootstrapped) {
    return (
      <div className="min-h-screen bg-[#FFF7EE] flex items-center justify-center p-4">
        <div className="rounded-2xl bg-white border border-[#EEDCC9] px-6 py-4 text-xs font-bold text-[#5C554E]">
          Loading Admin Console...
        </div>
      </div>
    );
  }

  if (!adminLoggedIn) {
    return (
      <div className="min-h-screen bg-[#FFF7EE] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#EEDCC9] p-8 text-center space-y-4">
          <div className="h-12 w-12 rounded-2xl bg-[#FEE2E2] text-[#991B1B] mx-auto flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#1F1D1B]">Staff Sign-In Required</h1>
          <p className="text-xs text-[#5C554E]">
            Please authenticate with your staff account to access {showroom.brandName} Admin
            Console.
          </p>
          <Link
            href="/admin/login"
            className="inline-block rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white font-bold text-xs px-6 py-3"
          >
            Go to Staff Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF7EE] flex flex-col lg:flex-row">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 rounded-xl bg-[#1F1D1B] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          {toastMessage}
        </div>
      )}

      <aside className="lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-[#EEDCC9] p-5 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center justify-between gap-2 pb-5 border-b border-[#F3E5D5]">
            <Link href="/admin" className="flex items-center gap-2.5">
              <BrandLogo className="h-9 w-9" />
              <div>
                <p className="font-extrabold text-xs text-[#1F1D1B] leading-tight">
                  {showroom.brandName}
                </p>
                <p className="text-[11px] font-bold text-[#C8430A]">
                  Admin Console{adminRole ? ` • ${adminRole}` : ""}
                </p>
              </div>
            </Link>
            <div className="flex lg:hidden items-center gap-2">
              <Link
                href="/"
                className="inline-flex items-center gap-1 rounded-lg border border-[#EEDCC9] px-2.5 py-1.5 text-[11px] font-bold text-[#C8430A]"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Store
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await logoutAdmin();
                  router.push("/admin/login");
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EEDCC9] px-2.5 py-1.5 text-[11px] font-bold text-[#5C554E] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          </div>

          <nav aria-label="Admin navigation" className="mt-4 flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {ADMIN_NAV.map((item) => {
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);

              if (item.children) {
                return (
                  <div key={item.href} className="lg:space-y-1 flex lg:block items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setProductsMenuOpen((v) => !v)}
                      aria-expanded={productsMenuOpen}
                      className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? "bg-[#C8430A] text-white"
                          : "text-[#5C554E] hover:bg-[#FFF7EE] hover:text-[#1F1D1B]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <item.icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      {productsMenuOpen ? (
                        <ChevronUp className="w-3.5 h-3.5 shrink-0 hidden lg:block" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 shrink-0 hidden lg:block" />
                      )}
                    </button>
                    {productsMenuOpen && (
                      <div className="flex lg:flex-col gap-1 lg:pl-7">
                        {item.children.map((sub) => {
                          const subActive = pathname === sub.href;
                          return (
                            <Link
                              key={sub.href}
                              href={sub.href}
                              className={`block px-3 py-2 rounded-lg text-xs whitespace-nowrap transition-colors ${
                                subActive
                                  ? "bg-[#FEECE2] text-[#C8430A] font-bold"
                                  : "text-[#5C554E] hover:bg-[#FFF7EE] hover:text-[#1F1D1B] font-medium"
                              }`}
                            >
                              {sub.label}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? "bg-[#FEECE2] text-[#C8430A]"
                      : "text-[#5C554E] hover:bg-[#FFF7EE] hover:text-[#1F1D1B]"
                  }`}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block pt-4 border-t border-[#F3E5D5] space-y-1">
          <Link
            href="/"
            className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#C8430A] hover:bg-[#FFF7EE]"
          >
            <ExternalLink className="w-4 h-4" /> View Public Site
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logoutAdmin();
              router.push("/admin/login");
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium text-[#5C554E] hover:bg-[#FFF7EE] cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      <main id="main-content" tabIndex={-1} className="flex-1 p-5 sm:p-8 lg:p-10 max-w-7xl focus:outline-none">
        {children}
      </main>
    </div>
  );
}
