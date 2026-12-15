"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as Tabs from "@radix-ui/react-tabs";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ChevronRight,
  ShieldCheck,
  AlertTriangle,
  Plus,
  Minus,
  ShoppingBag,
  ClipboardList,
  MessageCircle,
  Maximize2,
  Star,
  Zap,
  X,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { ProductArtwork, ProductMedia } from "@/components/FestiveArtwork";
import { ProductCard } from "@/components/ProductCard";
import {
  formatINR,
  discountPercent,
  getEffectiveUnitPrice,
  formatWhatsappNumber,
  extractYouTubeVideoId,
} from "@/lib/utils";

export default function ProductDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const {
    products,
    addToCart,
    addToEnquiry,
    enquiryIds,
    showroom,
    trackWhatsappClick,
    addProductReview,
    customerProfile,
    showToast,
  } = useStore();

  const product = products.find(
    (p) => p.slug === slug && p.status === "Published"
  );

  const [activeThumb, setActiveThumb] = useState(0);
  const [qty, setQty] = useState(1);
  const [zoomOpen, setZoomOpen] = useState(false);

  // Review form state
  const [revAuthorDraft, setRevAuthorDraft] = useState<string | null>(null);
  const [revCityDraft, setRevCityDraft] = useState<string | null>(null);
  const revAuthor = revAuthorDraft ?? customerProfile.name;
  const revCity = revCityDraft ?? customerProfile.city;
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-[#1F1D1B]">Product Not Found</h1>
        <p className="text-sm text-[#5C554E]">
          The product you are looking for is unavailable or may have been removed from our catalogue.
        </p>
        <Link
          href="/shop"
          className="inline-block rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white font-bold text-sm px-6 py-3"
        >
          Browse Full Catalogue
        </Link>
      </div>
    );
  }

  const related = products
    .filter((p) => p.id !== product.id && p.status === "Published")
    .slice(0, 4);

  const uploadedGallery = [
    ...(product.imageUrl ? [product.imageUrl] : []),
    ...(product.galleryImages ?? []).filter((g) => g && g !== product.imageUrl),
  ];

  const galleryVariants = [
    product.artVariant,
    "amber",
    "terracotta",
    "emerald",
  ] as const;

  const hasCustomImages = uploadedGallery.length > 0;
  const thumbCount = hasCustomImages ? uploadedGallery.length : galleryVariants.length;

  const effectiveUnitPrice = getEffectiveUnitPrice(product, qty);
  const activeTierMinQty =
    [...(product.bulkTiers ?? [])]
      .filter((t) => qty >= t.minQty)
      .sort((a, b) => b.minQty - a.minQty)[0]?.minQty ?? null;
  const off = discountPercent(product.mrp, effectiveUnitPrice);
  const savings = Math.max(0, product.mrp - effectiveUnitPrice);
  const inEnquiry = enquiryIds.includes(product.id);
  const waNumber = formatWhatsappNumber(showroom.whatsappNumber, "919876543210");
  const waHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(
    `Hello ${showroom.brandName}, I want to enquire about ${product.name} (SKU: ${product.sku}).`
  )}`;

  const handleBuyNow = () => {
    addToCart(product.id, qty, false);
    router.push("/checkout");
  };

  const handlePostReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revComment.trim() || submittingReview) return;
    setSubmittingReview(true);
    try {
      const res = await addProductReview(product.id, {
        author: revAuthor.trim() || "Verified Buyer",
        city: revCity.trim() || "Tamil Nadu",
        rating: revRating,
        comment: revComment.trim(),
        verified: true,
      });
      if (res.ok) setRevComment("");
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#5C554E]">
        <Link href="/" className="hover:text-[#C8430A]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link href="/shop" className="hover:text-[#C8430A]">Catalogue</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link href={`/shop?category=${product.categorySlug}`} className="hover:text-[#C8430A]">
          {product.categoryName}
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="font-semibold text-[#1F1D1B]">{product.name}</span>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="relative aspect-[4/3] rounded-3xl overflow-hidden bg-white border border-[#EEDCC9] shadow-sm">
            {hasCustomImages ? (
              <ProductMedia
                product={product}
                imageSrc={uploadedGallery[activeThumb] ?? uploadedGallery[0]}
              />
            ) : (
              <ProductArtwork
                categorySlug={product.categorySlug}
                variant={galleryVariants[activeThumb] ?? product.artVariant}
              />
            )}
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label={`Zoom image for ${product.name}`}
              className="absolute bottom-4 right-4 z-20 inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-[#EEDCC9] px-3.5 py-1.5 text-xs font-bold text-[#1F1D1B] shadow-sm hover:border-[#C8430A] cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#C8430A]" /> Zoom
            </button>
          </div>

          <div className="grid grid-cols-4 gap-3">
            {Array.from({ length: thumbCount }).map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`View gallery angle ${idx + 1}`}
                onClick={() => setActiveThumb(idx)}
                className={`aspect-square rounded-2xl overflow-hidden border-2 transition-all cursor-pointer ${
                  activeThumb === idx
                    ? "border-[#C8430A] shadow-sm"
                    : "border-[#EEDCC9] opacity-80 hover:opacity-100"
                }`}
              >
                {hasCustomImages ? (
                  <ProductMedia product={product} imageSrc={uploadedGallery[idx]} />
                ) : (
                  <ProductArtwork
                    categorySlug={product.categorySlug}
                    variant={galleryVariants[idx]}
                  />
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white rounded-3xl border border-[#EEDCC9] p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#FEF3C7] text-[#92400E] px-3 py-1 text-xs font-bold">
                {product.categoryName}
              </span>
              {product.subCategory && (
                <span className="rounded-full bg-[#FFF7EE] border border-[#EEDCC9] text-[#5C554E] px-3 py-1 text-xs font-bold">
                  {product.subCategory}
                </span>
              )}
              {product.highlightBadge && (
                <span className="rounded-full bg-[#1F1D1B] text-[#FEF3C7] px-3 py-1 text-xs font-bold">
                  {product.highlightBadge}
                </span>
              )}
              {product.pesoCompliant && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#FEE2E2] text-[#991B1B] px-3 py-1 text-xs font-bold">
                  <ShieldCheck className="w-3.5 h-3.5" /> PESO Compliant
                </span>
              )}
              {product.greenCracker && (
                <span className="rounded-full bg-[#DCFCE7] text-[#15803D] px-3 py-1 text-xs font-bold">
                  Green Cracker
                </span>
              )}
            </div>
            <span className="text-xs font-semibold text-[#5C554E]">SKU: {product.sku}</span>
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              {product.name}
            </h1>
            <p className="text-xs text-[#5C554E] mt-1">
              Manufacturer:{" "}
              <strong className="text-[#1F1D1B]">{product.manufacturer}</strong> •{" "}
              <span className="inline-flex items-center gap-1 text-[#D97706] font-bold">
                <Star className="w-3.5 h-3.5 fill-current" /> {product.rating}
              </span>{" "}
              ({product.reviewCount} reviews)
            </p>
          </div>

          <p className="text-sm text-[#5C554E] leading-relaxed">{product.overviewBody}</p>

          <div className="rounded-2xl bg-[#FFF7EE] border border-[#EEDCC9] p-4 flex flex-wrap items-center justify-between gap-4">
            {showroom.showPrices !== false ? (
              <div>
                <div className="flex items-baseline gap-2.5">
                  <span className="text-3xl font-extrabold text-[#1F1D1B]">
                    {formatINR(effectiveUnitPrice)}
                  </span>
                  {product.mrp > effectiveUnitPrice && (
                    <span className="text-sm text-[#8C8278] line-through">
                      {formatINR(product.mrp)}
                    </span>
                  )}
                  {off > 0 && (
                    <span className="rounded-full bg-[#C8430A] text-white px-2.5 py-0.5 text-xs font-bold">
                      Save {formatINR(savings)} ({off}% OFF)
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#5C554E] mt-1">
                  {effectiveUnitPrice < product.price
                    ? `Bulk tier pricing active for ${qty} boxes!`
                    : "Adjust box quantity below to unlock bulk tier pricing"}
                </p>
              </div>
            ) : (
              <div>
                <p className="text-base font-extrabold text-[#C8430A]">
                  Factory-Direct Quote on Enquiry
                </p>
                <p className="text-[11px] text-[#5C554E] mt-0.5">
                  Add this item to your Bulk Enquiry list or chat on WhatsApp for wholesale rates.
                </p>
              </div>
            )}
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                product.stock > 0
                  ? "bg-[#DCFCE7] text-[#15803D]"
                  : "bg-[#FEE2E2] text-[#991B1B]"
              }`}
            >
              {product.stock > 0 ? `In Stock (${product.stock} boxes)` : "Out of Stock"}
            </span>
          </div>

          {showroom.showPrices !== false && product.bulkTiers.length > 0 && (
            <div>
              <p className="text-xs font-bold text-[#1F1D1B] mb-2">Bulk &amp; Wholesale Tiers</p>
              <div className="grid grid-cols-3 gap-2">
                {product.bulkTiers.map((tier) => {
                  const isActive = activeTierMinQty === tier.minQty;
                  return (
                    <button
                      key={tier.label}
                      type="button"
                      onClick={() => {
                        if (product.stock > 0 && product.stock < tier.minQty) {
                          showToast(
                            `Only ${product.stock} boxes in stock — ${tier.label} requires ${tier.minQty}+ boxes.`
                          );
                        }
                        setQty(Math.min(product.stock || 1, tier.minQty));
                      }}
                      className={`rounded-xl border p-2.5 text-center transition-colors cursor-pointer ${
                        isActive
                          ? "border-[#C8430A] bg-[#FEECE2]"
                          : "border-[#EEDCC9] bg-[#FDF4EA] hover:border-[#C8430A]"
                      }`}
                    >
                      <p className="text-[11px] text-[#5C554E] font-medium">{tier.label}</p>
                      <p className="text-sm font-extrabold text-[#C8430A] mt-0.5">
                        {formatINR(tier.unitPrice)}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 rounded-2xl bg-[#FDF4EA] border border-[#F3E5D5] p-4 text-xs">
            <div>
              <p className="text-[#5C554E]">Pack Contents</p>
              <p className="font-bold text-[#1F1D1B] mt-0.5">{product.packContents}</p>
            </div>
            <div>
              <p className="text-[#5C554E]">Burn Duration</p>
              <p className="font-bold text-[#1F1D1B] mt-0.5">{product.burnDuration}</p>
            </div>
            <div>
              <p className="text-[#5C554E]">Sound Profile</p>
              <p className="font-bold text-[#1F1D1B] mt-0.5">{product.soundProfile}</p>
            </div>
            <div>
              <p className="text-[#5C554E]">Recommended Age</p>
              <p className="font-bold text-[#1F1D1B] mt-0.5">{product.recommendedAge}</p>
            </div>
          </div>

          <div className="rounded-2xl bg-[#FFF7EE] border border-[#EEDCC9] p-4 flex items-start gap-3 text-xs text-[#5C554E]">
            <AlertTriangle className="w-5 h-5 text-[#C8430A] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <strong className="text-[#1F1D1B]">Safety Notice:</strong> {product.safetyInstruction}
            </p>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              {showroom.showPrices !== false ? (
                <>
                  <div className="inline-flex items-center rounded-xl border border-[#EEDCC9] bg-[#FFF7EE]">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      className="h-11 w-10 flex items-center justify-center text-[#1F1D1B] hover:text-[#C8430A]"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="px-3.5 text-sm font-extrabold">{qty}</span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      onClick={() => setQty((q) => Math.min(Math.max(1, product.stock), q + 1))}
                      className="h-11 w-10 flex items-center justify-center text-[#1F1D1B] hover:text-[#C8430A]"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={product.stock === 0}
                    onClick={() => addToCart(product.id, qty)}
                    className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-sm py-3 px-5 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" /> ADD TO CART ({formatINR(effectiveUnitPrice * qty)})
                  </button>

                  <button
                    type="button"
                    disabled={product.stock === 0}
                    onClick={handleBuyNow}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1F1D1B] hover:bg-[#373330] disabled:opacity-50 text-white font-bold text-sm py-3 px-5 cursor-pointer"
                  >
                    <Zap className="w-4 h-4 text-[#FEF3C7]" /> BUY NOW
                  </button>
                </>
              ) : null}
            </div>

            {(() => {
              const videoId = extractYouTubeVideoId(product.videoUrl);
              if (!videoId) return null;
              return (
                <div className="rounded-2xl border border-[#EEDCC9] bg-[#FFF7EE] p-3 space-y-2">
                  <p className="text-xs font-extrabold text-[#1F1D1B]">
                    Product Firing Demo Video
                  </p>
                  <div className="aspect-video rounded-xl overflow-hidden bg-black">
                    <iframe
                      src={`https://www.youtube-nocookie.com/embed/${videoId}`}
                      title={`${product.name} firing demonstration`}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  </div>
                </div>
              );
            })()}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => addToEnquiry(product.id)}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border py-3 px-4 text-xs font-bold cursor-pointer ${
                  inEnquiry
                    ? "bg-[#FEECE2] border-[#C8430A] text-[#C8430A]"
                    : "bg-white border-[#EEDCC9] text-[#1F1D1B] hover:border-[#C8430A]"
                }`}
              >
                <ClipboardList className="w-4 h-4" />
                {inEnquiry ? "ADDED TO ENQUIRY LIST" : "ADD TO BULK ENQUIRY"}
              </button>

              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={trackWhatsappClick}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white py-3 px-4 text-xs font-bold"
              >
                <MessageCircle className="w-4 h-4" /> WHATSAPP ENQUIRY
              </a>
            </div>
          </div>
        </div>
      </div>

      <Tabs.Root
        defaultValue="overview"
        className="bg-white rounded-3xl border border-[#EEDCC9] p-6 sm:p-8 shadow-sm"
      >
        <Tabs.List className="flex flex-wrap gap-2 pb-5 border-b border-[#F3E5D5]">
          {[
            { value: "overview", label: "Overview" },
            { value: "specs", label: "Specifications" },
            { value: "compliance", label: "Manufacturer & Compliance" },
            { value: "safety", label: `Safety & Reviews (${product.reviews.length})` },
          ].map((tab) => (
            <Tabs.Trigger
              key={tab.value}
              value={tab.value}
              className="rounded-xl px-4 py-2 text-xs sm:text-sm font-bold bg-[#FDF4EA] text-[#5C554E] data-[state=active]:bg-[#C8430A] data-[state=active]:text-white transition-colors cursor-pointer"
            >
              {tab.label}
            </Tabs.Trigger>
          ))}
        </Tabs.List>

        <Tabs.Content value="overview" className="pt-5 space-y-2">
          <h2 className="text-xl font-extrabold text-[#1F1D1B]">{product.overviewTitle}</h2>
          <p className="text-sm text-[#5C554E] leading-relaxed">{product.overviewBody}</p>
        </Tabs.Content>

        <Tabs.Content value="specs" className="pt-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {product.specs.map((spec) => (
              <div
                key={spec.label}
                className="flex justify-between rounded-xl bg-[#FFF7EE] border border-[#F3E5D5] px-4 py-3 text-xs"
              >
                <span className="text-[#5C554E] font-medium">{spec.label}</span>
                <span className="font-bold text-[#1F1D1B]">{spec.value}</span>
              </div>
            ))}
          </div>
        </Tabs.Content>

        <Tabs.Content value="compliance" className="pt-5 space-y-3 text-sm text-[#5C554E]">
          <p>
            <strong className="text-[#1F1D1B]">Licensed Manufacturer:</strong>{" "}
            {product.manufacturer}
          </p>
          <p>
            <strong className="text-[#1F1D1B]">PESO Approval / Batch Reference:</strong>{" "}
            {product.pesoBatchRef}
          </p>
          <p>
            <strong className="text-[#1F1D1B]">Emission Standard:</strong> CSIR-NEERI Green
            Fireworks formulation with reduced particulate emissions.
          </p>
        </Tabs.Content>

        <Tabs.Content value="safety" className="pt-5 space-y-6">
          <div className="rounded-2xl bg-[#FFF7EE] border border-[#EEDCC9] p-4 text-xs text-[#5C554E]">
            <strong className="text-[#1F1D1B]">Safety Guidelines:</strong> {product.safetyInstruction}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-3">
              <h3 className="font-bold text-sm text-[#1F1D1B]">Customer Reviews</h3>
              {product.reviews.length === 0 ? (
                <p className="text-xs text-[#5C554E]">
                  No reviews yet — be the first to share feedback on this product!
                </p>
              ) : (
                product.reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-[#EEDCC9] p-4 space-y-1.5"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#1F1D1B]">
                        {rev.author} • {rev.city}
                      </span>
                      <span className="text-[#D97706] font-bold">★ {rev.rating}.0</span>
                    </div>
                    <p className="text-xs text-[#5C554E]">{rev.comment}</p>
                    <p className="text-[10px] text-[#8C8278]">{rev.date} • Verified Buyer</p>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handlePostReview}
              className="lg:col-span-5 rounded-2xl bg-[#FDF4EA] border border-[#EEDCC9] p-5 space-y-3"
            >
              <h3 className="font-bold text-sm text-[#1F1D1B]">Write a Review</h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  aria-label="Reviewer name"
                  value={revAuthor}
                  onChange={(e) => setRevAuthorDraft(e.target.value)}
                  placeholder="Your Name"
                  className="rounded-xl border border-[#EEDCC9] bg-white px-3 py-2 text-xs"
                />
                <input
                  aria-label="Reviewer city"
                  value={revCity}
                  onChange={(e) => setRevCityDraft(e.target.value)}
                  placeholder="City"
                  className="rounded-xl border border-[#EEDCC9] bg-white px-3 py-2 text-xs"
                />
              </div>
              <select
                aria-label="Star rating"
                value={revRating}
                onChange={(e) => setRevRating(Number(e.target.value))}
                className="w-full rounded-xl border border-[#EEDCC9] bg-white px-3 py-2 text-xs font-bold"
              >
                <option value={5}>★★★★★ 5 Stars — Excellent</option>
                <option value={4}>★★★★☆ 4 Stars — Very Good</option>
                <option value={3}>★★★☆☆ 3 Stars — Good</option>
              </select>
              <textarea
                required
                aria-label="Review comment"
                rows={3}
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                placeholder="Share ignition smoothness, smoke level, or packaging quality..."
                className="w-full rounded-xl border border-[#EEDCC9] bg-white px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={submittingReview}
                className="w-full rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-xs py-2.5 cursor-pointer"
              >
                {submittingReview ? "Submitting..." : "Submit Review"}
              </button>
            </form>
          </div>
        </Tabs.Content>
      </Tabs.Root>

      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1F1D1B]">
            Related Festive Products
          </h2>
          <Link href="/shop" className="text-xs font-bold text-[#C8430A] hover:underline min-h-6 inline-flex items-center">
            View Full Catalogue
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {related.map((p) => (
            <ProductCard key={p.id} product={p} compact headingLevel="h3" />
          ))}
        </div>
      </section>

      <Dialog.Root open={zoomOpen} onOpenChange={setZoomOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs" />
          <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[92vw] max-w-2xl bg-white rounded-3xl border border-[#EEDCC9] p-4 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <Dialog.Title className="font-bold text-sm text-[#1F1D1B]">
                {product.name} ({product.sku})
              </Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Close zoom preview"
                  className="h-8 w-8 rounded-lg border border-[#EEDCC9] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#EEDCC9]">
              {hasCustomImages ? (
                <ProductMedia
                  product={product}
                  imageSrc={uploadedGallery[activeThumb] ?? uploadedGallery[0]}
                />
              ) : (
                <ProductArtwork
                  categorySlug={product.categorySlug}
                  variant={galleryVariants[activeThumb] ?? product.artVariant}
                />
              )}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
