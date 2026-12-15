"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, ShoppingBag, Sparkles } from "lucide-react";
import type { StoreSliderBanner } from "@/data/store";

export function StoreSlidersCarousel({ sliders }: { sliders: StoreSliderBanner[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [liveStatus, setLiveStatus] = useState("");

  const activeSlides = sliders.filter((s) => s.active !== false);
  const total = activeSlides.length;

  useEffect(() => {
    const track = trackRef.current;
    if (!track || total === 0) return;

    let rafId = 0;
    const getNearestIdx = () => {
      const children = Array.from(track.children) as HTMLElement[];
      if (children.length === 0) return 0;
      const center = track.scrollLeft + track.clientWidth / 2;
      let bestIdx = 0;
      let bestDist = Infinity;
      children.forEach((child, idx) => {
        const childCenter = child.offsetLeft + child.clientWidth / 2;
        const dist = Math.abs(center - childCenter);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });
      return bestIdx;
    };

    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const idx = getNearestIdx();
        setActiveIndex(idx);
      });
    };

    const onScrollEnd = () => {
      const idx = getNearestIdx();
      setActiveIndex(idx);
      setLiveStatus(`Slide ${idx + 1} of ${total}`);
    };

    track.addEventListener("scroll", onScroll, { passive: true });
    track.addEventListener("scrollend", onScrollEnd);
    return () => {
      cancelAnimationFrame(rafId);
      track.removeEventListener("scroll", onScroll);
      track.removeEventListener("scrollend", onScrollEnd);
    };
  }, [total]);

  if (total === 0) return null;

  const goToSlide = (targetIdx: number) => {
    const track = trackRef.current;
    if (!track) return;
    const bounded = ((targetIdx % total) + total) % total;
    const slide = track.children[bounded] as HTMLElement | undefined;
    if (!slide) return;
    setActiveIndex(bounded);
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({
      left: slide.offsetLeft,
      behavior: reduced ? "auto" : "smooth",
    });
    setLiveStatus(`Slide ${bounded + 1} of ${total}`);
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Storefront Promotions"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
    >
      <div className="relative">
        {total > 1 && (
          <div className="pointer-events-none absolute inset-y-0 left-2 right-2 z-20 flex items-center justify-between">
            <button
              type="button"
              onClick={() => goToSlide(activeIndex - 1)}
              aria-label="Previous slide"
              className="pointer-events-auto h-10 w-10 rounded-full bg-white/90 hover:bg-white border border-[#EEDCC9] text-[#1F1D1B] shadow-md flex items-center justify-center cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8430A]"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => goToSlide(activeIndex + 1)}
              aria-label="Next slide"
              className="pointer-events-auto h-10 w-10 rounded-full bg-white/90 hover:bg-white border border-[#EEDCC9] text-[#1F1D1B] shadow-md flex items-center justify-center cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C8430A]"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}

        <div
          ref={trackRef}
          tabIndex={0}
          role="group"
          aria-label="Promotional Slides"
          style={{
            overscrollBehaviorX: "contain",
            scrollSnapType: "x mandatory",
            scrollbarWidth: "none",
          }}
          className="flex gap-4 overflow-x-auto rounded-3xl touch-manipulation focus-visible:outline-2 focus-visible:outline-[#C8430A]"
        >
          {activeSlides.map((slide, idx) => {
            const ctaHref = slide.ctaLink || "/shop";
            const isExternal = /^https?:\/\//i.test(ctaHref);
            return (
              <div
                key={slide.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${idx + 1} of ${total}`}
                className="flex-[0_0_100%] snap-center rounded-3xl bg-gradient-to-r from-[#C8430A] via-[#B43A08] to-[#9A3412] text-white border border-[#EEDCC9] overflow-hidden shadow-md grid grid-cols-1 lg:grid-cols-12 items-center"
              >
                <div
                  className={`${
                    slide.imageUrl ? "lg:col-span-7" : "lg:col-span-12"
                  } p-6 sm:p-10 lg:px-14 space-y-4`}
                >
                  {slide.badge && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wide">
                      <Sparkles className="w-3.5 h-3.5 text-[#C8430A]" />
                      {slide.badge}
                    </span>
                  )}
                  <h2 className="text-2xl sm:text-4xl font-extrabold leading-tight">
                    {slide.title}
                  </h2>
                  {slide.subtitle && (
                    <p className="text-sm sm:text-base text-white/90 max-w-xl leading-relaxed">
                      {slide.subtitle}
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
                        {slide.ctaText || "Shop Now"} <ArrowRight className="w-4 h-4" />
                      </a>
                    ) : (
                      <Link
                        href={ctaHref}
                        className="inline-flex items-center gap-2 rounded-xl bg-white text-[#C8430A] hover:bg-[#FFF7EE] font-extrabold text-sm px-6 py-3 shadow-sm transition-colors"
                      >
                        <ShoppingBag className="w-4 h-4" />
                        {slide.ctaText || "Shop Now"} <ArrowRight className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                </div>

                {slide.imageUrl && (
                  <div className="lg:col-span-5 p-4 sm:p-6 lg:pr-12">
                    <div className="aspect-[16/10] rounded-2xl overflow-hidden border-2 border-white/25 bg-white/10 shadow-lg">
                      <img
                        src={slide.imageUrl}
                        alt={slide.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {liveStatus}
        </p>

        {total > 1 && (
          <nav
            aria-label="Choose a slide"
            className="mt-4 flex items-center justify-center gap-2"
          >
            {activeSlides.map((slide, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => goToSlide(idx)}
                  aria-current={isCurrent ? "true" : undefined}
                  aria-label={`Go to slide ${idx + 1}: ${slide.title}`}
                  className={`h-6 px-1.5 flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#C8430A] rounded-full`}
                >
                  <span
                    className={`block rounded-full transition-all ${
                      isCurrent
                        ? "w-7 h-2.5 bg-[#C8430A] ring-2 ring-[#FEECE2]"
                        : "w-2.5 h-2.5 bg-[#EEDCC9] hover:bg-[#DFC3A6]"
                    }`}
                  />
                </button>
              );
            })}
          </nav>
        )}
      </div>
    </section>
  );
}
