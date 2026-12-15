"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AdminShell } from "@/components/AdminShell";
import { AdminProductForm, createBlankProduct } from "@/components/AdminProductForm";
import { useStore } from "@/context/StoreContext";
import type { Product } from "@/data/store";

export default function AdminNewProductPage() {
  const router = useRouter();
  const { categories } = useStore();
  const [draft, setDraft] = useState<Product>(() => createBlankProduct(categories));

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              href="/admin/products"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#C8430A] hover:underline mb-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Products &amp; Inventory
            </Link>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              Add New Product
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-0.5">
              Create a new product listing with media, YouTube demo, pricing tiers, and safety specs.
            </p>
          </div>
        </div>

        <AdminProductForm
          editing={draft}
          setEditing={setDraft}
          isNewMode={true}
          onCancelNew={() => router.push("/admin/products")}
          onSaved={() => router.push("/admin/products")}
        />
      </div>
    </AdminShell>
  );
}
