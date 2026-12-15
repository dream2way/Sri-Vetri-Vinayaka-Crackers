"use client";

import React from "react";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { X, Plus, Minus, Trash2, ShoppingBag, ClipboardList, ArrowRight } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { ProductMedia } from "@/components/FestiveArtwork";
import { formatINR, calculateCartTotals, checkPincodeServiceability } from "@/lib/utils";

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    appliedCoupon,
    coupons,
    pincode,
    convertCartToEnquiry,
    showroom,
  } = useStore();

  const activeCoupon = coupons.find((c) => c.code === appliedCoupon);
  const pinInfo = checkPincodeServiceability(pincode, {
    tnShippingFee: showroom.tnShippingFee,
    southIndiaShippingFee: showroom.southIndiaShippingFee,
  });
  const totals = calculateCartTotals(cart, activeCoupon, {
    baseShipping: pinInfo.baseShipping,
    freeShippingThreshold: showroom.freeShippingThreshold,
    gstRatePercent: showroom.gstRatePercent,
  });
  const minOrderMet = totals.subtotal >= (showroom.minParcelOrder ?? 500);

  return (
    <Dialog.Root open={cartOpen} onOpenChange={setCartOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-[#FFF7EE] border-l border-[#EEDCC9] shadow-2xl flex flex-col focus:outline-none">
          <div className="bg-white px-5 py-4 border-b border-[#EEDCC9] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#C8430A]" />
              <Dialog.Title className="font-extrabold text-base text-[#1F1D1B]">
                Your Festive Cart ({cart.reduce((s, c) => s + c.quantity, 0)})
              </Dialog.Title>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close cart"
                className="h-8 w-8 rounded-lg border border-[#EEDCC9] flex items-center justify-center text-[#5C554E] hover:text-[#1F1D1B]"
              >
                <X className="w-4 h-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {cart.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#EEDCC9] p-8 text-center">
                <ShoppingBag className="w-10 h-10 text-[#C8430A] mx-auto mb-3 opacity-80" />
                <p className="font-bold text-[#1F1D1B]">Your cart is empty</p>
                <p className="text-xs text-[#5C554E] mt-1">
                  Explore Sivakasi sparklers, flower pots, and gift boxes.
                </p>
                <Link
                  href="/shop"
                  onClick={() => setCartOpen(false)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] text-white text-xs font-semibold px-4 py-2.5"
                >
                  <ShoppingBag className="w-3.5 h-3.5" /> Shop Crackers <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              cart.map(({ product, quantity, effectiveUnitPrice }) => {
                const hasBulkSavings = effectiveUnitPrice < product.price;
                return (
                  <div
                    key={product.id}
                    className="bg-white rounded-2xl border border-[#EEDCC9] p-3 flex gap-3"
                  >
                    <div className="h-16 w-16 rounded-xl overflow-hidden border border-[#F3E5D5] shrink-0">
                      <ProductMedia product={product} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          href={`/products/${product.slug}`}
                          onClick={() => setCartOpen(false)}
                          className="text-sm font-bold text-[#1F1D1B] hover:text-[#C8430A] truncate"
                        >
                          {product.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeFromCart(product.id)}
                          aria-label={`Remove ${product.name}`}
                          className="text-[#8C8278] hover:text-[#991B1B]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5C554E]">
                        <span>{product.sku}</span>
                        <span>•</span>
                        <span>{formatINR(effectiveUnitPrice)}/box</span>
                        {hasBulkSavings && (
                          <span className="rounded-full bg-[#DCFCE7] text-[#15803D] px-1.5 py-0.2 font-bold">
                            Bulk Tier
                          </span>
                        )}
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-lg border border-[#EEDCC9] bg-[#FFF7EE]">
                          <button
                            type="button"
                            aria-label={`Decrease quantity for ${product.name}`}
                            onClick={() => updateCartQty(product.id, quantity - 1)}
                            className="h-7 w-7 flex items-center justify-center text-[#1F1D1B] hover:text-[#C8430A]"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-2.5 text-xs font-bold">{quantity}</span>
                          <button
                            type="button"
                            disabled={quantity >= product.stock}
                            aria-label={`Increase quantity for ${product.name}`}
                            onClick={() => updateCartQty(product.id, quantity + 1)}
                            className="h-7 w-7 flex items-center justify-center text-[#1F1D1B] hover:text-[#C8430A] disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-extrabold text-[#1F1D1B]">
                          {formatINR(effectiveUnitPrice * quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {cart.length > 0 && (
            <div className="bg-white border-t border-[#EEDCC9] p-5 space-y-3">
              {!minOrderMet && (
                <div className="rounded-xl bg-[#FEF3C7] text-[#92400E] px-3 py-2 text-xs font-medium">
                  Add {formatINR((showroom.minParcelOrder ?? 500) - totals.subtotal)} more for parcel dispatch (or select Showroom Pickup).
                </div>
              )}
              {(showroom.freeShippingThreshold ?? 2000) > 0 &&
                totals.subtotal < (showroom.freeShippingThreshold ?? 2000) && (
                <p className="text-[11px] text-[#5C554E]">
                  Add {formatINR((showroom.freeShippingThreshold ?? 2000) - totals.subtotal)} more for{" "}
                  <span className="font-semibold text-[#15803D]">FREE parcel shipping</span>.
                </p>
              )}

              <div className="space-y-1 text-xs text-[#5C554E]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-[#1F1D1B]">{formatINR(totals.subtotal)}</span>
                </div>
                {totals.tierSavings > 0 && (
                  <div className="flex justify-between text-[#15803D]">
                    <span>Bulk Tier Savings</span>
                    <span className="font-semibold">−{formatINR(totals.tierSavings)}</span>
                  </div>
                )}
                {totals.discount > 0 && (
                  <div className="flex justify-between text-[#15803D]">
                    <span>Coupon ({appliedCoupon})</span>
                    <span className="font-semibold">−{formatINR(totals.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Estimated GST (18%)</span>
                  <span className="font-semibold text-[#1F1D1B]">{formatINR(totals.gst)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span className="font-semibold text-[#15803D]">
                    {totals.shipping === 0 ? "FREE" : formatINR(totals.shipping)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#F3E5D5] text-sm font-extrabold text-[#1F1D1B]">
                  <span>Estimated Total</span>
                  <span>{formatINR(totals.total)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <Link
                  href="/cart"
                  onClick={() => setCartOpen(false)}
                  className="text-center rounded-xl border border-[#EEDCC9] hover:border-[#C8430A] py-2.5 text-xs font-bold text-[#1F1D1B]"
                >
                  View Full Cart
                </Link>
                <Link
                  href="/checkout"
                  onClick={() => setCartOpen(false)}
                  className="text-center rounded-xl bg-[#C8430A] hover:bg-[#A83607] py-2.5 text-xs font-bold text-white"
                >
                  Checkout →
                </Link>
              </div>

              <button
                type="button"
                onClick={convertCartToEnquiry}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FDF4EA] hover:bg-[#FEECE2] border border-[#EEDCC9] py-2 text-xs font-semibold text-[#C8430A] cursor-pointer"
              >
                <ClipboardList className="w-3.5 h-3.5" />
                Also Copy Cart to Bulk Enquiry List
              </button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
