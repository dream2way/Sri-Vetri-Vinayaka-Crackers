"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus, Minus, Trash2, Tag, Truck, ClipboardList, ArrowRight } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { ProductMedia } from "@/components/FestiveArtwork";
import { formatINR, calculateCartTotals, checkPincodeServiceability } from "@/lib/utils";

export default function CartPage() {
  const {
    cart,
    updateCartQty,
    removeFromCart,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    coupons,
    pincode,
    setPincode,
    convertCartToEnquiry,
    showroom,
  } = useStore();

  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);

  const activeCouponObj = coupons.find((c) => c.code === appliedCoupon);
  const pinInfo = checkPincodeServiceability(pincode, {
    tnShippingFee: showroom.tnShippingFee,
    southIndiaShippingFee: showroom.southIndiaShippingFee,
  });
  const totals = calculateCartTotals(cart, activeCouponObj, {
    baseShipping: pinInfo.baseShipping,
    freeShippingThreshold: showroom.freeShippingThreshold,
    gstRatePercent: showroom.gstRatePercent,
  });

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyCoupon(couponInput);
    setCouponError(res.ok ? null : res.message);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">Shopping Cart</h1>
          <p className="text-xs sm:text-sm text-[#5C554E] mt-1">
            Bulk tier discounts apply automatically as box quantities increase.
          </p>
        </div>
        <Link href="/shop" className="text-xs font-bold text-[#C8430A] hover:underline min-h-6 inline-flex items-center">
          ← Continue Shopping
        </Link>
      </div>

      {cart.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#EEDCC9] p-12 text-center">
          <p className="text-lg font-extrabold text-[#1F1D1B]">Your cart is currently empty</p>
          <p className="text-sm text-[#5C554E] mt-1">
            Explore Sivakasi sparklers, flower pots, chakkars, and gift boxes.
          </p>
          <Link
            href="/shop"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#C8430A] text-white font-bold text-sm px-6 py-3"
          >
            Browse All Products <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-3">
            {cart.map(({ product, quantity, effectiveUnitPrice }) => {
              const hasBulkSavings = effectiveUnitPrice < product.price;
              return (
                <div
                  key={product.id}
                  className="bg-white rounded-2xl border border-[#EEDCC9] p-4 flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <div className="h-20 w-24 rounded-xl overflow-hidden border border-[#F3E5D5] shrink-0">
                    <ProductMedia product={product} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-block rounded-full bg-[#FEF3C7] text-[#92400E] px-2 py-0.5 text-[10px] font-bold">
                            {product.sku}
                          </span>
                          {hasBulkSavings && (
                            <span className="inline-block rounded-full bg-[#DCFCE7] text-[#15803D] px-2 py-0.5 text-[10px] font-bold">
                              Bulk Tier Discount Active
                            </span>
                          )}
                        </div>
                        <Link
                          href={`/products/${product.slug}`}
                          className="block font-extrabold text-sm sm:text-base text-[#1F1D1B] hover:text-[#C8430A] mt-1"
                        >
                          {product.name}
                        </Link>
                        <p className="text-xs text-[#5C554E]">
                          {product.packContents} • {formatINR(effectiveUnitPrice)} / box
                          {hasBulkSavings && (
                            <span className="line-through text-[#8C8278] ml-1.5">
                              {formatINR(product.price)}
                            </span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${product.name}`}
                        onClick={() => removeFromCart(product.id)}
                        className="h-8 w-8 rounded-lg border border-[#EEDCC9] flex items-center justify-center text-[#5C554E] hover:text-[#991B1B]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-xl border border-[#EEDCC9] bg-[#FFF7EE]">
                        <button
                          type="button"
                          aria-label={`Decrease quantity for ${product.name}`}
                          onClick={() => updateCartQty(product.id, quantity - 1)}
                          className="h-8 w-8 flex items-center justify-center"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-xs font-extrabold">{quantity}</span>
                        <button
                          type="button"
                          disabled={quantity >= product.stock}
                          aria-label={`Increase quantity for ${product.name}`}
                          onClick={() => updateCartQty(product.id, quantity + 1)}
                          className="h-8 w-8 flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-base font-extrabold text-[#1F1D1B]">
                        {formatINR(effectiveUnitPrice * quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="lg:col-span-4 bg-white rounded-2xl border border-[#EEDCC9] p-5 space-y-5">
            <h2 className="font-extrabold text-base text-[#1F1D1B]">Order Summary</h2>

            <form onSubmit={handleApplyCoupon} className="space-y-2">
              <label htmlFor="cart-coupon-input" className="text-xs font-bold text-[#1F1D1B] flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#C8430A]" /> Festive Coupon Code
              </label>
              <div className="flex gap-2">
                <input
                  id="cart-coupon-input"
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Try DIWALI10 or FESTIVE500"
                  className="flex-1 rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs font-semibold uppercase"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#1F1D1B] text-white px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {appliedCoupon && (
                <div
                  className={`flex items-center justify-between rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    totals.discount > 0
                      ? "bg-[#DCFCE7] text-[#15803D]"
                      : "bg-[#FEF3C7] text-[#92400E]"
                  }`}
                >
                  <span>
                    {totals.discount > 0
                      ? `Applied: ${appliedCoupon}`
                      : `${appliedCoupon} inactive (check min order or eligible items)`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      removeCoupon();
                      setCouponError(null);
                    }}
                    className="underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}
              {couponError && (
                <p className="text-[11px] text-[#991B1B]">{couponError}</p>
              )}
            </form>

            <div className="pt-3 border-t border-[#F3E5D5] space-y-2">
              <label htmlFor="cart-pincode-input" className="text-xs font-bold text-[#1F1D1B] flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#C8430A]" /> Pincode Serviceability
              </label>
              <input
                id="cart-pincode-input"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs font-semibold"
              />
              <p
                className={`text-[11px] font-medium ${
                  pinInfo.serviceable ? "text-[#15803D]" : "text-[#B45309]"
                }`}
              >
                {pinInfo.zoneLabel} {pinInfo.serviceable ? `(${pinInfo.etaDays})` : ""}
              </p>
            </div>

            <div className="pt-3 border-t border-[#F3E5D5] space-y-2 text-xs text-[#5C554E]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-bold text-[#1F1D1B]">{formatINR(totals.subtotal)}</span>
              </div>
              {totals.tierSavings > 0 && (
                <div className="flex justify-between text-[#15803D]">
                  <span>Bulk Tier Savings</span>
                  <span className="font-bold">−{formatINR(totals.tierSavings)}</span>
                </div>
              )}
              {totals.discount > 0 && (
                <div className="flex justify-between text-[#15803D]">
                  <span>Coupon Discount ({appliedCoupon})</span>
                  <span className="font-bold">−{formatINR(totals.discount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>GST ({showroom.gstRatePercent ?? 18}% HSN 3604)</span>
                <span className="font-bold text-[#1F1D1B]">{formatINR(totals.gst)}</span>
              </div>
              <div className="flex justify-between">
                <span>Parcel Shipping</span>
                <span className="font-bold text-[#15803D]">
                  {totals.shipping === 0 ? "FREE" : formatINR(totals.shipping)}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-[#EEDCC9] text-base font-extrabold text-[#1F1D1B]">
                <span>Total Payable</span>
                <span>{formatINR(totals.total)}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              {totals.subtotal < (showroom.minParcelOrder ?? 500) && (
                <p className="rounded-xl bg-[#FEF3C7] text-[#92400E] px-3 py-2 text-[11px] font-semibold">
                  Add {formatINR((showroom.minParcelOrder ?? 500) - totals.subtotal)} more for parcel dispatch (minimum {formatINR(showroom.minParcelOrder ?? 500)}), or choose Showroom Pickup at checkout.
                </p>
              )}
              <Link
                href="/checkout"
                className="block w-full text-center rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white font-bold text-sm py-3.5 transition-colors"
              >
                Proceed to Checkout →
              </Link>
              <button
                type="button"
                onClick={convertCartToEnquiry}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-[#FDF4EA] hover:border-[#C8430A] text-[#C8430A] text-xs font-bold py-2.5 cursor-pointer"
              >
                <ClipboardList className="w-4 h-4" /> Convert Cart to Bulk Enquiry
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
