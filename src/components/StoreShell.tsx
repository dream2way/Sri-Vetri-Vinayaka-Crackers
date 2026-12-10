"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CartDrawer } from "@/components/CartDrawer";
import { FloatingActions } from "@/components/FloatingActions";

const MINIMAL_SHELL_PREFIXES = ["/admin", "/account", "/login", "/register", "/forgot-password"];

export function StoreShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isMinimalShell = MINIMAL_SHELL_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );

  if (isMinimalShell) {
    return (
      <>
        {children}
        {pathname.startsWith("/account") && <CartDrawer />}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col pb-16 md:pb-0">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {children}
      </main>
      <Footer />
      <CartDrawer />
      <FloatingActions />
    </div>
  );
}
