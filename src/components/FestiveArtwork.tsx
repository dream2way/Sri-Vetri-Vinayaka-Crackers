"use client";

import React, { useId } from "react";
import { ImageOff } from "lucide-react";
import type { CategorySlug, Product } from "@/data/store";

export function BrandLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" fill="none" className={className} aria-hidden="true">
      <circle cx="22" cy="22" r="20" fill="#FFF7EE" stroke="#D97706" strokeWidth="2.4" />
      <circle cx="22" cy="22" r="16.2" stroke="#FDE68A" strokeWidth="1" strokeDasharray="2.5 2.5" />
      <path
        d="M22 9L24.4 17.6L33 20L24.4 22.4L22 31L19.6 22.4L11 20L19.6 17.6L22 9Z"
        fill="#C8430A"
      />
      <circle cx="22" cy="20" r="2.6" fill="#FEF3C7" />
      <circle cx="14.5" cy="13.5" r="1.4" fill="#D97706" />
      <circle cx="29.5" cy="13.5" r="1.4" fill="#D97706" />
      <circle cx="15" cy="28" r="1.2" fill="#D97706" />
      <circle cx="29" cy="28" r="1.2" fill="#D97706" />
    </svg>
  );
}

const PALETTES: Record<
  Product["artVariant"],
  { bg: string; glow: string; primary: string; secondary: string; spark: string }
> = {
  gold: {
    bg: "from-[#FFF7E6] via-[#FDE8C8] to-[#FAD8A4]",
    glow: "#F59E0B",
    primary: "#C8430A",
    secondary: "#D97706",
    spark: "#FEF3C7",
  },
  crimson: {
    bg: "from-[#FFF1F2] via-[#FFE4E6] to-[#FECDD3]",
    glow: "#E11D48",
    primary: "#B91C1C",
    secondary: "#F59E0B",
    spark: "#FFFBEB",
  },
  terracotta: {
    bg: "from-[#FFF3EB] via-[#FDE2D1] to-[#FBD1B7]",
    glow: "#EA580C",
    primary: "#C8430A",
    secondary: "#9A3412",
    spark: "#FEF3C7",
  },
  amber: {
    bg: "from-[#FFFBEB] via-[#FEF3C7] to-[#FDE68A]",
    glow: "#D97706",
    primary: "#B45309",
    secondary: "#C8430A",
    spark: "#FFFFFF",
  },
  emerald: {
    bg: "from-[#ECFDF5] via-[#D1FAE5] to-[#A7F3D0]",
    glow: "#059669",
    primary: "#047857",
    secondary: "#D97706",
    spark: "#FEF9C3",
  },
  indigo: {
    bg: "from-[#EEF2FF] via-[#E0E7FF] to-[#C7D2FE]",
    glow: "#4F46E5",
    primary: "#3730A3",
    secondary: "#F59E0B",
    spark: "#FFFFFF",
  },
};

const BUILTIN_ART_SLUGS = new Set([
  "sparklers",
  "flower-pots",
  "ground-chakkars",
  "fountains",
  "assorted",
  "gift-boxes",
]);

export function ProductArtwork({
  categorySlug,
  variant = "gold",
  className = "w-full h-full",
  badgeText,
}: {
  categorySlug: CategorySlug;
  variant?: Product["artVariant"];
  className?: string;
  badgeText?: string;
}) {
  const p = PALETTES[variant];
  const isCustomSlug = !BUILTIN_ART_SLUGS.has(categorySlug);
  const uid = useId().replace(/:/g, "");
  const gradId = `g-${String(categorySlug).replace(/[^a-zA-Z0-9_-]/g, "")}-${variant}-${uid}`;

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br ${p.bg} flex items-center justify-center select-none ${className}`}
    >
      {/* Ambient radial glow */}
      <div
        className="absolute w-40 h-40 rounded-full opacity-25 blur-2xl"
        style={{ backgroundColor: p.glow }}
      />
      {/* Decorative festive dots */}
      <svg viewBox="0 0 220 180" className="w-full h-full relative z-10 p-4" aria-hidden="true">
        <defs>
          <radialGradient id={gradId} cx="50%" cy="45%" r="50%">
            <stop offset="0%" stopColor={p.spark} stopOpacity="0.95" />
            <stop offset="100%" stopColor={p.glow} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="110" cy="82" r="56" fill={`url(#${gradId})`} />
        <circle cx="38" cy="36" r="2.2" fill={p.secondary} opacity="0.55" />
        <circle cx="182" cy="44" r="2.6" fill={p.primary} opacity="0.45" />
        <circle cx="46" cy="140" r="2" fill={p.primary} opacity="0.4" />
        <circle cx="176" cy="136" r="2.2" fill={p.secondary} opacity="0.55" />

        {categorySlug === "sparklers" && (
          <g>
            <line x1="65" y1="142" x2="122" y2="66" stroke="#78716C" strokeWidth="3.5" strokeLinecap="round" />
            <line x1="88" y1="148" x2="136" y2="74" stroke="#57534E" strokeWidth="3.5" strokeLinecap="round" />
            <path
              d="M122 66L127 42M122 66L146 58M122 66L140 86M122 66L100 50M122 66L98 76"
              stroke={p.secondary}
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <path
              d="M136 74L154 62M136 74L156 88M136 74L124 98"
              stroke={p.primary}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="122" cy="66" r="7" fill="#FFFBEB" stroke={p.secondary} strokeWidth="2.5" />
            <circle cx="136" cy="74" r="5" fill="#FFFBEB" stroke={p.primary} strokeWidth="2" />
          </g>
        )}

        {categorySlug === "flower-pots" && (
          <g>
            <path d="M84 146L104 92H116L136 146H84Z" fill={p.primary} />
            <path d="M90 130H130M96 114H124" stroke="#FEF3C7" strokeWidth="2.5" />
            <path
              d="M110 90C102 64 82 48 68 38M110 90C108 58 104 38 104 24M110 90C114 58 124 38 134 26M110 90C122 64 140 50 156 42"
              stroke={p.secondary}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray="4 4"
            />
            <circle cx="110" cy="88" r="6" fill="#FEF3C7" />
          </g>
        )}

        {categorySlug === "ground-chakkars" && (
          <g>
            <circle cx="110" cy="92" r="34" fill="none" stroke={p.primary} strokeWidth="6" strokeDasharray="10 4" />
            <circle cx="110" cy="92" r="22" fill="none" stroke={p.secondary} strokeWidth="4.5" strokeDasharray="7 3" />
            <circle cx="110" cy="92" r="9" fill="#FEF3C7" stroke={p.primary} strokeWidth="3" />
            <path
              d="M66 92C66 64 88 46 112 46M154 92C154 120 132 138 108 138"
              stroke={p.secondary}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="3 4"
            />
          </g>
        )}

        {categorySlug === "fountains" && (
          <g>
            <rect x="92" y="96" width="36" height="50" rx="5" fill={p.primary} />
            <rect x="92" y="106" width="36" height="10" fill="#FEF3C7" opacity="0.85" />
            <path
              d="M110 94V26M110 94L84 36M110 94L136 36M110 94L66 56M110 94L154 56"
              stroke={p.secondary}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray="5 4"
            />
            <circle cx="84" cy="36" r="3.5" fill={p.primary} />
            <circle cx="110" cy="26" r="4" fill="#FEF3C7" stroke={p.secondary} strokeWidth="1.5" />
            <circle cx="136" cy="36" r="3.5" fill={p.primary} />
          </g>
        )}

        {categorySlug === "assorted" && (
          <g>
            <rect x="54" y="66" width="112" height="76" rx="10" fill={p.primary} />
            <rect x="54" y="66" width="112" height="20" rx="6" fill={p.secondary} />
            <rect x="104" y="66" width="12" height="76" fill="#FEF3C7" />
            <path d="M92 66C92 52 108 52 110 66C112 52 128 52 128 66" stroke="#FEF3C7" strokeWidth="3.5" fill="none" />
            <path d="M110 26L113 38L125 41L113 44L110 56L107 44L95 41L107 38L110 26Z" fill={p.secondary} />
          </g>
        )}

        {categorySlug === "gift-boxes" && (
          <g>
            <rect x="60" y="62" width="100" height="82" rx="10" fill="#9A3412" />
            <rect x="66" y="68" width="88" height="70" rx="7" fill={p.primary} stroke="#FDE68A" strokeWidth="2" />
            <rect x="105" y="62" width="10" height="82" fill="#FDE68A" />
            <rect x="60" y="96" width="100" height="10" fill="#FDE68A" />
            <circle cx="110" cy="101" r="11" fill="#FFFBEB" stroke="#D97706" strokeWidth="2.5" />
            <path d="M110 94L112 99L117 101L112 103L110 108L108 103L103 101L108 99L110 94Z" fill="#C8430A" />
          </g>
        )}

        {isCustomSlug && (
          <g>
            <path
              d="M110 34V66M110 110V142M58 88H90M130 88H162M73 51L95 73M125 103L147 125M147 51L125 73M95 103L73 125"
              stroke={p.secondary}
              strokeWidth="3"
              strokeLinecap="round"
              strokeDasharray="4 4"
            />
            <circle cx="110" cy="88" r="18" fill={p.primary} stroke="#FEF3C7" strokeWidth="2.5" />
            <path d="M110 75L113.5 84.5L123 88L113.5 91.5L110 101L106.5 91.5L97 88L106.5 84.5L110 75Z" fill="#FEF3C7" />
          </g>
        )}
      </svg>

      {badgeText && (
        <span className="absolute top-3 left-3 z-20 rounded-full bg-white/90 backdrop-blur-sm border border-[#EEDCC9] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F1D1B]">
          {badgeText}
        </span>
      )}
    </div>
  );
}

/**
 * Renders the admin-uploaded product photo when present; falls back to
 * category festive artwork on the storefront unless `noFallback` is set.
 */
export function ProductMedia({
  product,
  imageSrc,
  className = "w-full h-full",
  noFallback = false,
}: {
  product: Pick<Product, "name" | "categorySlug" | "artVariant" | "imageUrl" | "galleryImages">;
  imageSrc?: string;
  className?: string;
  noFallback?: boolean;
}) {
  const src = imageSrc ?? (product.imageUrl || product.galleryImages?.[0]);
  if (src) {
    return (
      <div className={`relative overflow-hidden bg-[#FFF7EE] ${className}`}>
        <img
          src={src}
          alt={product.name || "Product image"}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  if (noFallback) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#FFF7EE] text-[#8C8278] ${className}`}
      >
        <ImageOff className="w-4 h-4" />
      </div>
    );
  }

  return (
    <ProductArtwork
      categorySlug={product.categorySlug}
      variant={product.artVariant}
      className={className}
    />
  );
}
