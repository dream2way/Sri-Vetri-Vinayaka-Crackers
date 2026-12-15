"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  MapPin,
  Store,
  CreditCard,
  Smartphone,
  Landmark,
  Banknote,
  ShieldCheck,
  CheckCircle2,
  Lock,
  X,
} from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { type OrderRecord } from "@/data/store";
import { formatINR, calculateCartTotals, checkPincodeServiceability } from "@/lib/utils";
import { BrandLogo } from "@/components/FestiveArtwork";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface PendingGatewaySession {
  orderId: string;
  razorpayOrderId: string;
  amountPaise: number;
  couponCode: string | null;
  gatewayMode: string;
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const {
    cart,
    appliedCoupon,
    removeCoupon,
    coupons,
    addOrder,
    clearCart,
    showroom,
    customerProfile,
    addresses,
    pincode: savedPincode,
    showToast,
  } = useStore();

  const defaultAddr = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [deliveryMode, setDeliveryMode] = useState<"delivery" | "pickup">("delivery");
  const [formDraft, setFormDraft] = useState<{
    selectedAddrId?: string;
    name?: string;
    phone?: string;
    email?: string;
    address?: string;
    city?: string;
    pincode?: string;
  }>({});
  const selectedAddrId = formDraft.selectedAddrId ?? defaultAddr?.id ?? "custom";
  const name = formDraft.name ?? (defaultAddr?.name || customerProfile.name);
  const phone = formDraft.phone ?? (defaultAddr?.phone || customerProfile.phone);
  const email = formDraft.email ?? customerProfile.email;
  const address = formDraft.address ?? (defaultAddr?.line || "");
  const city = formDraft.city ?? (defaultAddr?.city || customerProfile.city);
  const pincode = formDraft.pincode ?? (defaultAddr?.pincode || savedPincode);
  const [slot, setSlot] = useState("Morning (9 AM – 1 PM)");
  const [paymentMethod, setPaymentMethod] =
    useState<OrderRecord["paymentMethod"]>("Cash on Delivery");
  const [upiId, setUpiId] = useState("");

  const [gatewayStatus, setGatewayStatus] = useState<{
    configured: boolean;
    demoAllowed: boolean;
    mode: string;
  }>({
    configured: false,
    demoAllowed: false,
    mode: "DEMO",
  });
  const [submitting, setSubmitting] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const methodTouchedRef = useRef(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [demoModal, setDemoModal] = useState<PendingGatewaySession | null>(null);

  useEffect(() => {
    fetch("/api/payments/create-order")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          const configured = Boolean(d.configured);
          const demoAllowed = Boolean(d.demoAllowed);
          setGatewayStatus({ configured, demoAllowed, mode: d.mode });
          if (!methodTouchedRef.current) {
            if (configured || demoAllowed) {
              setPaymentMethod("UPI");
            } else {
              setPaymentMethod("Cash on Delivery");
            }
          }
        }
      })
      .catch(() => {});
  }, []);

  const applySavedAddress = (addrId: string) => {
    const found = addresses.find((a) => a.id === addrId);
    if (found) {
      setFormDraft((d) => ({
        ...d,
        selectedAddrId: addrId,
        name: found.name,
        phone: found.phone,
        address: found.line,
        city: found.city,
        pincode: found.pincode,
      }));
    } else {
      setFormDraft((d) => ({ ...d, selectedAddrId: addrId }));
    }
  };

  const activeCouponObj = coupons.find((c) => c.code === appliedCoupon);
  const pinInfo = checkPincodeServiceability(pincode, {
    tnShippingFee: showroom.tnShippingFee,
    southIndiaShippingFee: showroom.southIndiaShippingFee,
  });
  const totals = calculateCartTotals(cart, activeCouponObj, {
    isPickup: deliveryMode === "pickup",
    baseShipping: pinInfo.baseShipping,
    freeShippingThreshold: showroom.freeShippingThreshold,
    gstRatePercent: showroom.gstRatePercent,
  });

  const verifyAndFinish = async (payload: {
    orderId: string;
    razorpay_order_id: string;
    razorpay_payment_id?: string;
    razorpay_signature?: string;
    couponCode?: string | null;
    simulateDemoSuccess?: boolean;
  }) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.verified) {
        setErrorMsg(data.error || "Payment verification failed");
        setSubmitting(false);
        return;
      }
      setRedirecting(true);
      addOrder(data.order);
      clearCart();
      setDemoModal(null);
      showToast("Payment verified! Generating GST Invoice...");
      router.push(`/orders/${data.order.id}/invoice`);
    } catch {
      setErrorMsg("Unable to verify payment. Please try again.");
      setSubmitting(false);
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliveryMode,
          slot,
          customerName: name,
          customerEmail: email,
          customerPhone: phone,
          address: deliveryMode === "pickup" ? showroom.address : address,
          city: deliveryMode === "pickup" ? "Sivakasi" : city,
          pincode: deliveryMode === "pickup" ? "626123" : pincode,
          paymentMethod,
          couponCode: totals.discount > 0 ? appliedCoupon : null,
          items: cart.map((c) => ({
            productId: c.product.id,
            sku: c.product.sku,
            qty: c.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to initialize checkout");
        setSubmitting(false);
        return;
      }

      if (data.cod) {
        setRedirecting(true);
        addOrder(data.order);
        clearCart();
        router.push(`/orders/${data.order.id}/invoice`);
        return;
      }

      if (data.gatewayMode !== "DEMO") {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          setErrorMsg("Unable to load Razorpay Checkout SDK.");
          setSubmitting(false);
          return;
        }
        const rzp = new window.Razorpay({
          key: data.keyId,
          amount: data.amountPaise,
          currency: data.currency,
          name: showroom.brandName,
          description: `Order ${data.order.id}`,
          order_id: data.razorpayOrderId,
          prefill: {
            name,
            email,
            contact: phone,
            ...(upiId.trim() ? { vpa: upiId.trim() } : {}),
          },
          theme: { color: "#C8430A" },
          handler: (response: {
            razorpay_payment_id: string;
            razorpay_order_id: string;
            razorpay_signature: string;
          }) => {
            void verifyAndFinish({
              orderId: data.order.id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              couponCode: data.couponCode,
            });
          },
          modal: {
            ondismiss: () => setSubmitting(false),
          },
        });
        rzp.open();
        return;
      }

      // Demo Gateway Modal (when live Razorpay keys aren't set yet)
      setSubmitting(false);
      setDemoModal({
        orderId: data.order.id,
        razorpayOrderId: data.razorpayOrderId,
        amountPaise: data.amountPaise,
        couponCode: data.couponCode,
        gatewayMode: data.gatewayMode,
      });
    } catch {
      setErrorMsg("Network error initializing payment.");
      setSubmitting(false);
    }
  };

  if (cart.length === 0 && !redirecting) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-[#1F1D1B]">No items in cart for checkout</h1>
        <Link
          href="/shop"
          className="inline-block rounded-xl bg-[#C8430A] text-white font-bold text-sm px-6 py-3"
        >
          Return to Shop
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="mb-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] text-[#92400E] px-3 py-1 text-xs font-bold">
          <ShieldCheck className="w-3.5 h-3.5" />
          {gatewayStatus.configured
            ? `Razorpay (${gatewayStatus.mode}) + GST Invoice`
            : gatewayStatus.demoAllowed
              ? "Signed Sandbox Payment Gateway + GST Invoice"
              : "Pay on Pickup / Cash on Delivery + GST Invoice"}
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B] mt-2">
          Complete Your Festive Order
        </h1>
      </div>

      {errorMsg && (
        <div className="mb-6 rounded-2xl bg-[#FEE2E2] border border-[#FECACA] px-4 py-3 text-xs font-bold text-[#991B1B]">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4">
            <h2 className="font-extrabold text-base text-[#1F1D1B]">
              1. Delivery or Showroom Pickup
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDeliveryMode("delivery")}
                className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                  deliveryMode === "delivery"
                    ? "border-[#C8430A] bg-[#FEECE2]/50"
                    : "border-[#EEDCC9] bg-white"
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm text-[#1F1D1B]">
                  <MapPin className="w-4 h-4 text-[#C8430A]" /> Parcel / Doorstep Dispatch
                </div>
                <p className="text-xs text-[#5C554E] mt-1">
                  Licensed fireworks parcel transport across Tamil Nadu &amp; South India.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setDeliveryMode("pickup")}
                className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                  deliveryMode === "pickup"
                    ? "border-[#C8430A] bg-[#FEECE2]/50"
                    : "border-[#EEDCC9] bg-white"
                }`}
              >
                <div className="flex items-center gap-2 font-bold text-sm text-[#1F1D1B]">
                  <Store className="w-4 h-4 text-[#C8430A]" /> Sivakasi Showroom Pickup
                </div>
                <p className="text-xs text-[#5C554E] mt-1">
                  Zero shipping fee • Collect packed order from {showroom.address}.
                </p>
              </button>
            </div>

            {deliveryMode === "delivery" && addresses.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#1F1D1B]">Saved Addresses</p>
                <div className="flex flex-wrap gap-2">
                  {addresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => applySavedAddress(addr.id)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs cursor-pointer ${
                        selectedAddrId === addr.id
                          ? "border-[#C8430A] bg-[#FEECE2]/50 font-bold"
                          : "border-[#EEDCC9] bg-[#FFF7EE]"
                      }`}
                    >
                      <span className="block text-[#1F1D1B]">{addr.label}</span>
                      <span className="text-[11px] text-[#5C554E]">
                        {addr.city} – {addr.pincode}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <label htmlFor="checkout-name" className="block text-xs font-bold mb-1">Full Name</label>
                <input
                  id="checkout-name"
                  required
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setFormDraft((d) => ({ ...d, name: e.target.value }))}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="checkout-phone" className="block text-xs font-bold mb-1">Mobile / WhatsApp</label>
                <input
                  id="checkout-phone"
                  required
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setFormDraft((d) => ({ ...d, phone: e.target.value }))}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="checkout-email" className="block text-xs font-bold mb-1">Email (For GST Invoice)</label>
                <input
                  id="checkout-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setFormDraft((d) => ({ ...d, email: e.target.value }))}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                />
              </div>
            </div>

            {deliveryMode === "delivery" && (
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label htmlFor="checkout-address" className="block text-xs font-bold mb-1">Delivery Address</label>
                    <input
                      id="checkout-address"
                      required
                      autoComplete="street-address"
                      value={address}
                      onChange={(e) =>
                        setFormDraft((d) => ({ ...d, selectedAddrId: "custom", address: e.target.value }))
                      }
                      className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-city" className="block text-xs font-bold mb-1">City &amp; Pincode</label>
                    <div className="flex gap-2">
                      <input
                        id="checkout-city"
                        required
                        aria-label="City"
                        autoComplete="address-level2"
                        value={city}
                        onChange={(e) =>
                          setFormDraft((d) => ({ ...d, selectedAddrId: "custom", city: e.target.value }))
                        }
                        className="w-1/2 rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                      />
                      <input
                        required
                        aria-label="Pincode"
                        autoComplete="postal-code"
                        inputMode="numeric"
                        maxLength={6}
                        value={pincode}
                        onChange={(e) =>
                          setFormDraft((d) => ({ ...d, selectedAddrId: "custom", pincode: e.target.value }))
                        }
                        className="w-1/2 rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                      />
                    </div>
                  </div>
                </div>
                <p
                  className={`text-xs font-semibold ${
                    pinInfo.serviceable ? "text-[#15803D]" : "text-[#B45309]"
                  }`}
                >
                  {pinInfo.zoneLabel} {pinInfo.serviceable ? `• ETA ${pinInfo.etaDays}` : ""}
                </p>
              </div>
            )}

            <div>
              <label htmlFor="checkout-slot" className="block text-xs font-bold mb-1">Preferred Dispatch / Pickup Slot</label>
              <select
                id="checkout-slot"
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                className="w-full sm:w-72 rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
              >
                <option>Morning (9 AM – 1 PM)</option>
                <option>Afternoon (2 PM – 6 PM)</option>
                <option>Evening (6 PM – 9 PM)</option>
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-extrabold text-base text-[#1F1D1B]">
                2. Payment Method
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  gatewayStatus.configured
                    ? "bg-[#DCFCE7] text-[#15803D]"
                    : "bg-[#FEF3C7] text-[#92400E]"
                }`}
              >
                {gatewayStatus.configured
                  ? "Razorpay Live SDK"
                  : gatewayStatus.demoAllowed
                    ? "HMAC Signed Demo Gateway"
                    : "COD / Pickup Active (Online Payment Soon)"}
              </span>
            </div>

            {!gatewayStatus.configured && !gatewayStatus.demoAllowed && (
              <p className="rounded-xl bg-[#FFF7EE] border border-[#EEDCC9] px-3.5 py-2.5 text-xs text-[#5C554E]">
                Online UPI, Card, and Net Banking payments are being activated. Please place your order via{" "}
                <strong className="text-[#1F1D1B]">Pay on Pickup / COD</strong> or submit a{" "}
                <Link href="/enquiry" className="font-bold text-[#C8430A] hover:underline">
                  Bulk Enquiry
                </Link>.
              </p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { id: "UPI", label: "UPI / GPay", icon: Smartphone },
                { id: "Card", label: "Credit / Debit", icon: CreditCard },
                { id: "Net Banking", label: "Net Banking", icon: Landmark },
                { id: "Cash on Delivery", label: "Pay on Pickup / COD", icon: Banknote },
              ].map((m) => {
                const onlineDisabled =
                  m.id !== "Cash on Delivery" &&
                  !gatewayStatus.configured &&
                  !gatewayStatus.demoAllowed;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={onlineDisabled}
                    onClick={() => {
                      methodTouchedRef.current = true;
                      setPaymentMethod(m.id as OrderRecord["paymentMethod"]);
                    }}
                    className={`rounded-2xl border p-3.5 flex flex-col items-center gap-1.5 text-xs font-bold ${
                      onlineDisabled
                        ? "border-[#F3E5D5] bg-[#FDF4EA]/60 text-[#8C8278] opacity-60 cursor-not-allowed"
                        : paymentMethod === m.id
                          ? "border-[#C8430A] bg-[#FEECE2]/60 text-[#C8430A] cursor-pointer"
                          : "border-[#EEDCC9] text-[#1F1D1B] cursor-pointer"
                    }`}
                  >
                    <m.icon className="w-5 h-5" />
                    <span>{m.label}</span>
                    {onlineDisabled && (
                      <span className="text-[10px] font-semibold text-[#92400E]">
                        Coming Soon
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {paymentMethod === "UPI" && (
              <div className="rounded-xl bg-[#FFF7EE] border border-[#EEDCC9] p-4 space-y-2">
                <label htmlFor="checkout-upi" className="block text-xs font-bold text-[#1F1D1B]">
                  UPI ID (Optional for Razorpay Prefill)
                </label>
                <input
                  id="checkout-upi"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  className="w-full sm:w-80 rounded-xl border border-[#EEDCC9] bg-white px-3 py-2 text-sm"
                />
              </div>
            )}
          </div>
        </div>

        <aside className="lg:col-span-4 bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4">
          <h2 className="font-extrabold text-base text-[#1F1D1B]">Order Summary</h2>
          <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
            {cart.map(({ product, quantity, effectiveUnitPrice }) => (
              <div key={product.id} className="flex justify-between text-xs">
                <span className="text-[#5C554E]">
                  {product.name} × <strong className="text-[#1F1D1B]">{quantity}</strong>
                </span>
                <span className="font-bold text-[#1F1D1B]">
                  {formatINR(effectiveUnitPrice * quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#F3E5D5] space-y-1.5 text-xs text-[#5C554E]">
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
                <span>Discount ({appliedCoupon})</span>
                <span className="font-bold">−{formatINR(totals.discount)}</span>
              </div>
            )}
            {appliedCoupon && totals.discount === 0 && (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-[#FEF3C7] text-[#92400E] px-2.5 py-1.5 text-[11px] font-semibold">
                <span>{appliedCoupon} inactive for current cart</span>
                <button
                  type="button"
                  onClick={removeCoupon}
                  className="underline cursor-pointer shrink-0"
                >
                  Remove
                </button>
              </div>
            )}
            <div className="flex justify-between">
              <span>GST (18%)</span>
              <span className="font-bold text-[#1F1D1B]">{formatINR(totals.gst)}</span>
            </div>
            <div className="flex justify-between">
              <span>Shipping</span>
              <span className="font-bold text-[#15803D]">
                {totals.shipping === 0 ? "FREE" : formatINR(totals.shipping)}
              </span>
            </div>
            <div className="flex justify-between pt-3 border-t border-[#EEDCC9] text-base font-extrabold text-[#1F1D1B]">
              <span>Grand Total</span>
              <span>{formatINR(totals.total)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={
              submitting ||
              (deliveryMode === "delivery" &&
                (totals.subtotal < 500 || !pinInfo.valid || !pinInfo.serviceable))
            }
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#C8430A] hover:bg-[#A83607] disabled:opacity-50 text-white font-bold text-sm py-3.5 cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {submitting
              ? "Initializing Gateway..."
              : totals.total < 1
                ? "Place Free Order (Coupon Applied)"
                : paymentMethod === "Cash on Delivery"
                  ? "Confirm COD Order"
                  : `Proceed to Pay ${formatINR(totals.total)}`}
          </button>
          {deliveryMode === "delivery" && totals.subtotal < 500 && (
            <p className="text-[11px] text-[#991B1B] text-center font-semibold">
              Minimum order ₹500 required for parcel dispatch (or choose Showroom Pickup).
            </p>
          )}
          {deliveryMode === "delivery" && (!pinInfo.valid || !pinInfo.serviceable) && (
            <p className="text-[11px] text-[#991B1B] text-center font-semibold">
              {pinInfo.zoneLabel}. Choose Showroom Pickup or submit a{" "}
              <Link href="/enquiry" className="underline">
                Bulk Enquiry
              </Link>
              .
            </p>
          )}
        </aside>
      </form>

      {/* Demo Razorpay / UPI Payment Verification Modal */}
      <Dialog.Root open={Boolean(demoModal)} onOpenChange={(o) => !o && setDemoModal(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs" />
          <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[92vw] max-w-md bg-white rounded-3xl border border-[#EEDCC9] p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-[#F3E5D5] pb-4">
              <div className="flex items-center gap-2.5">
                <BrandLogo className="h-8 w-8" />
                <div>
                  <Dialog.Title className="font-extrabold text-sm text-[#1F1D1B]">
                    {showroom.brandName}
                  </Dialog.Title>
                  <p className="text-[11px] text-[#5C554E]">
                    Razorpay / UPI Sandbox Checkout
                  </p>
                </div>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Cancel payment"
                  className="h-8 w-8 rounded-lg border border-[#EEDCC9] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </Dialog.Close>
            </div>

            {demoModal && (
              <div className="space-y-4">
                <div className="rounded-2xl bg-[#FFF7EE] border border-[#EEDCC9] p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[#5C554E]">Payable Amount ({paymentMethod})</p>
                    <p className="text-2xl font-extrabold text-[#1F1D1B]">
                      {formatINR(demoModal.amountPaise / 100)}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#DCFCE7] text-[#15803D] px-3 py-1 text-[11px] font-bold inline-flex items-center gap-1">
                    <Lock className="w-3 h-3" /> 256-bit HMAC
                  </span>
                </div>

                <div className="text-xs text-[#5C554E] space-y-1">
                  <p>
                    Order Reference: <strong className="text-[#1F1D1B]">{demoModal.orderId}</strong>
                  </p>
                  <p>
                    Gateway Order ID:{" "}
                    <strong className="text-[#1F1D1B]">{demoModal.razorpayOrderId}</strong>
                  </p>
                  {paymentMethod === "UPI" && upiId.trim() && (
                    <p>
                      UPI Handle: <strong className="text-[#1F1D1B]">{upiId.trim()}</strong>
                    </p>
                  )}
                </div>

                {errorMsg && (
                  <div className="rounded-xl bg-[#FEE2E2] text-[#991B1B] px-3.5 py-2.5 text-xs font-bold">
                    {errorMsg}
                  </div>
                )}

                <div className="space-y-2 pt-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      void verifyAndFinish({
                        orderId: demoModal.orderId,
                        razorpay_order_id: demoModal.razorpayOrderId,
                        couponCode: demoModal.couponCode,
                        simulateDemoSuccess: true,
                      })
                    }
                    className="w-full rounded-xl bg-[#15803D] hover:bg-[#166534] text-white font-bold text-xs py-3.5 cursor-pointer"
                  >
                    {submitting ? "Verifying HMAC Signature..." : "Approve & Complete Payment"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDemoModal(null)}
                    className="w-full rounded-xl border border-[#EEDCC9] text-[#5C554E] font-bold text-xs py-2.5 cursor-pointer"
                  >
                    Cancel Payment
                  </button>
                </div>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
