"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ShieldCheck,
  Sparkles,
  Truck,
  Award,
  Phone,
  MapPin,
  Clock,
  ArrowRight,
  MessageCircle,
  ClipboardList,
  ShoppingBag,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { ProductArtwork } from "@/components/FestiveArtwork";
import { ProductCard } from "@/components/ProductCard";
import { StoreSlidersCarousel } from "@/components/StoreSlidersCarousel";
import { formatINR, formatWhatsappNumber } from "@/lib/utils";

export default function HomePage() {
  const { products, categories, showroom, trackWhatsappClick } = useStore();
  const featuredProducts = products.filter((p) => p.status === "Published" && p.featured).slice(0, 4);
  const activeSliders = [...(showroom.sliders ?? [])]
    .filter((s) => s.active !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="space-y-14 sm:space-y-20 pt-6 sm:pt-8">
      {/* HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-[#FDF4EA] border border-[#EEDCC9] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] px-3.5 py-1 text-xs font-extrabold tracking-wide uppercase">
              <Sparkles className="w-3.5 h-3.5 text-[#C8430A]" />
              THE JOY OF CELEBRATION
            </span>

            <h1 className="mt-4 text-3xl sm:text-5xl font-extrabold tracking-tight text-[#1F1D1B] leading-[1.1]">
              LIGHT UP YOUR <span className="text-[#C8430A]">MOMENTS</span>
            </h1>

            <p className="mt-4 text-sm sm:text-base text-[#5C554E] max-w-xl leading-relaxed">
              Shop 100% PESO-compliant Sivakasi fireworks &amp; NEERI Green Crackers directly from{" "}
              <strong className="text-[#1F1D1B]">{showroom.brandName}</strong>. Order online with
              GST tax invoices or build a bulk enquiry list for corporate &amp; wedding events.
            </p>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/shop"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white font-bold text-sm px-6 py-3.5 transition-colors shadow-sm"
              >
                <ShoppingBag className="w-4 h-4" /> SHOP CRACKERS <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/enquiry"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#C8430A] bg-white hover:bg-[#FEECE2] text-[#C8430A] font-bold text-sm px-5 py-3.5 transition-colors"
              >
                <ClipboardList className="w-4 h-4" /> BULK ENQUIRY
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#EEDCC9] bg-white hover:border-[#1F1D1B] text-[#1F1D1B] font-semibold text-sm px-5 py-3.5 transition-colors"
              >
                CONTACT SHOP
              </Link>
            </div>

            <div className="mt-7 pt-5 border-t border-[#EEDCC9] flex flex-wrap gap-5 text-xs text-[#5C554E]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#15803D]">
                <ShieldCheck className="w-4 h-4" /> PESO Approved Stock
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Truck className="w-4 h-4 text-[#C8430A]" />{" "}
                {(showroom.freeShippingThreshold ?? 2000) === 0
                  ? "Free TN Parcel Shipping"
                  : `Free TN Parcel Shipping ${formatINR(showroom.freeShippingThreshold ?? 2000)}+`}
              </span>
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Award className="w-4 h-4 text-[#D97706]" /> Direct Sivakasi Factory Rates
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 p-6 sm:p-8 lg:p-10">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="grid grid-cols-2 gap-3"
            >
              <div className="rounded-2xl overflow-hidden border border-[#EEDCC9] aspect-square shadow-sm">
                <ProductArtwork
                  categorySlug="sparklers"
                  variant="gold"
                  badgeText="Green Cracker"
                />
              </div>
              <div className="rounded-2xl overflow-hidden border border-[#EEDCC9] aspect-square shadow-sm mt-4">
                <ProductArtwork
                  categorySlug="flower-pots"
                  variant="crimson"
                  badgeText="Best Seller"
                />
              </div>
              <div className="rounded-2xl overflow-hidden border border-[#EEDCC9] aspect-square shadow-sm -mt-4">
                <ProductArtwork
                  categorySlug="fountains"
                  variant="emerald"
                  badgeText="45s Show"
                />
              </div>
              <div className="rounded-2xl overflow-hidden border border-[#EEDCC9] aspect-square shadow-sm">
                <ProductArtwork
                  categorySlug="gift-boxes"
                  variant="amber"
                  badgeText="Gift Packs"
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* STORE SLIDERS CAROUSEL (Controlled from Admin Panel) */}
      {activeSliders.length > 0 && <StoreSlidersCarousel sliders={activeSliders} />}

      {/* SPECIAL OFFER BANNER (Controlled from Admin Panel) */}
      {showroom.specialOfferEnabled && showroom.specialOfferTitle && (() => {
        const ctaHref = showroom.specialOfferCtaLink || "/shop";
        const isExternal = /^https?:\/\//i.test(ctaHref);
        return (
          <section
            aria-label="Special Offer"
            className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
          >
            <div className="rounded-3xl bg-gradient-to-r from-[#C8430A] via-[#B43A08] to-[#9A3412] text-white border border-[#EEDCC9] overflow-hidden shadow-md grid grid-cols-1 lg:grid-cols-12 items-center">
              <div
                className={`${
                  showroom.specialOfferImageUrl ? "lg:col-span-7" : "lg:col-span-12"
                } p-6 sm:p-10 space-y-4`}
              >
                {showroom.specialOfferBadge && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide">
                    <Sparkles className="w-3.5 h-3.5 text-[#C8430A]" />
                    {showroom.specialOfferBadge}
                  </span>
                )}
                <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight">
                  {showroom.specialOfferTitle}
                </h2>
                {showroom.specialOfferSubtitle && (
                  <p className="text-sm sm:text-base text-white/90 max-w-xl leading-relaxed">
                    {showroom.specialOfferSubtitle}
                  </p>
                )}
                <div className="pt-1">
                  {isExternal ? (
                    <a
                      href={ctaHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl bg-white text-[#C8430A] hover:bg-[#FFF7EE] font-extrabold text-sm px-6 py-3 shadow-sm transition-colors"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      {showroom.specialOfferCtaText || "Shop Offer Now"}{" "}
                      <ArrowRight className="w-4 h-4" />
                    </a>
                  ) : (
                    <Link
                      href={ctaHref}
                      className="inline-flex items-center gap-2 rounded-xl bg-white text-[#C8430A] hover:bg-[#FFF7EE] font-extrabold text-sm px-6 py-3 shadow-sm transition-colors"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      {showroom.specialOfferCtaText || "Shop Offer Now"}{" "}
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  )}
                </div>
              </div>

              {showroom.specialOfferImageUrl && (
                <div className="lg:col-span-5 p-4 sm:p-6">
                  <div className="aspect-[16/10] rounded-2xl overflow-hidden border-2 border-white/25 bg-white/10 shadow-lg">
                    <img
                      src={showroom.specialOfferImageUrl}
                      alt={showroom.specialOfferTitle}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}
            </div>
          </section>
        );
      })()}

      {/* EXPLORE OUR COLLECTION (6 CATEGORIES) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#C8430A]">
              Curated Categories
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B] mt-1">
              EXPLORE OUR COLLECTION
            </h2>
          </div>
          <Link
            href="/categories"
            className="text-sm font-bold text-[#C8430A] hover:underline inline-flex items-center gap-1 min-h-6"
          >
            View All {categories.length} Categories <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {categories.map((cat) => {
            const catPrices = products
              .filter((p) => p.status === "Published" && p.categorySlug === cat.slug)
              .map((p) => p.price);
            const minPrice =
              catPrices.length > 0 ? Math.min(...catPrices) : cat.startingPrice;
            return (
              <Link
                key={cat.slug}
                href={`/shop?category=${cat.slug}`}
                className="group bg-white rounded-2xl border border-[#EEDCC9] hover:border-[#C8430A] p-3 transition-all hover:shadow-md flex flex-col"
              >
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#F3E5D5]">
                  {cat.imageUrl ? (
                    <img
                      src={cat.imageUrl}
                      alt={cat.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <ProductArtwork
                      categorySlug={cat.slug}
                      variant={
                        cat.slug === "flower-pots"
                          ? "crimson"
                          : cat.slug === "ground-chakkars"
                            ? "terracotta"
                            : cat.slug === "fountains"
                              ? "emerald"
                              : cat.slug === "assorted"
                                ? "indigo"
                                : "gold"
                      }
                      className="group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                </div>
                <div className="mt-3 flex-1 flex flex-col justify-between">
                  <h3 className="font-bold text-sm text-[#1F1D1B] group-hover:text-[#C8430A]">
                    {cat.shortName}
                  </h3>
                  {showroom.showPrices !== false ? (
                    <p className="text-[11px] text-[#5C554E] mt-1">
                      From <span className="font-bold text-[#1F1D1B]">{formatINR(minPrice)}</span>
                    </p>
                  ) : (
                    <p className="text-[11px] font-semibold text-[#C8430A] mt-1">
                      Request Quote →
                    </p>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* FEATURED COLLECTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-7">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#C8430A]">
              Festive Favourites
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B] mt-1">
              FEATURED COLLECTION
            </h2>
          </div>
          <Link
            href="/shop"
            className="text-sm font-bold text-[#C8430A] hover:underline inline-flex items-center gap-1 min-h-6"
          >
            Browse Full Shop <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {featuredProducts.map((product) => (
            <ProductCard key={product.id} product={product} headingLevel="h3" />
          ))}
        </div>
      </section>

      {/* WHY CHOOSE US + SIVAKASI HERITAGE */}
      <section className="bg-[#FDF4EA] border-y border-[#EEDCC9] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-4">
              <span className="inline-block rounded-full bg-[#FEECE2] text-[#C8430A] px-3 py-1 text-xs font-bold">
                Sivakasi Heritage Since 1998
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
                Trusted Direct-from-Sivakasi Quality &amp; Safety
              </h2>
              <p className="text-sm text-[#5C554E] leading-relaxed">
                Every box stocked at {showroom.brandName} is sourced from licensed Sivakasi
                manufacturers including Sri Kaliswari, Standard, Ayyan, and Coronation Fireworks —
                tested for reliable ignition and clean packaging.
              </p>
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 text-sm font-bold text-[#C8430A] hover:underline min-h-6"
              >
                Read Our Heritage &amp; Safety Promise <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                {
                  icon: ShieldCheck,
                  title: "PESO & Green Certified",
                  desc: "Compliant batch codes and NEERI-approved low-emission formulations.",
                },
                {
                  icon: Award,
                  title: "Factory-Direct Pricing",
                  desc: "Up to 40% off MRP with transparent bulk tier discounts on every product.",
                },
                {
                  icon: Truck,
                  title: "Safe Parcel Dispatch",
                  desc: "Moisture-sealed corrugated packing via authorized parcel carriers & showroom pickup.",
                },
                {
                  icon: MessageCircle,
                  title: "Dedicated WhatsApp Desk",
                  desc: "Instant support for corporate hampers, apartment orders, and wedding shows.",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-2"
                >
                  <div className="h-10 w-10 rounded-xl bg-[#FEECE2] text-[#C8430A] flex items-center justify-center">
                    <item.icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-sm text-[#1F1D1B]">{item.title}</h3>
                  <p className="text-xs text-[#5C554E] leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* BULK CTA + SHOWROOM CARD */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-3xl bg-[#C8430A] text-white p-7 sm:p-10 flex flex-col justify-between">
            <div>
              <span className="inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                Corporate &amp; Apartment Bulk Orders
              </span>
              <h2 className="mt-4 text-2xl sm:text-3xl font-extrabold leading-tight">
                Planning a Big Diwali or Wedding Celebration?
              </h2>
              <p className="mt-3 text-sm text-white/90 max-w-lg">
                Build a custom Bulk Enquiry List or send your requirements straight to our Sivakasi
                wholesale desk via WhatsApp for carton rates and GST billing.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/enquiry"
                className="rounded-xl bg-white text-[#C8430A] hover:bg-[#FFF7EE] font-bold text-sm px-5 py-3 transition-colors"
              >
                Open Bulk Enquiry List
              </Link>
              <a
                href={`https://wa.me/${formatWhatsappNumber(showroom.whatsappNumber, "919876543210")}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={trackWhatsappClick}
                className="inline-flex items-center gap-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-sm px-5 py-3 transition-colors"
              >
                <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-3xl bg-white border border-[#EEDCC9] p-7 flex flex-col justify-between space-y-5">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-[#C8430A]">
                Visit Our Showroom
              </p>
              <h3 className="text-xl font-extrabold text-[#1F1D1B] mt-1">
                Sivakasi Main Counter
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-[#5C554E]">
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#C8430A] shrink-0 mt-1" />
                  <span>{showroom.address}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-[#C8430A] shrink-0" />
                  <span className="font-semibold text-[#1F1D1B]">{showroom.phone}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#C8430A] shrink-0" />
                  <span>{showroom.hours}</span>
                </li>
              </ul>
            </div>
            <Link
              href="/contact"
              className="text-center rounded-xl border border-[#EEDCC9] hover:border-[#C8430A] py-3 text-sm font-bold text-[#1F1D1B]"
            >
              View Showroom Map &amp; Contact Form
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
