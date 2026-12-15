"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { Printer, CheckCircle2, ArrowLeft } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { type OrderRecord } from "@/data/store";
import { BrandLogo } from "@/components/FestiveArtwork";
import { formatINR } from "@/lib/utils";

export default function OrderInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { orders, showroom, adminLoggedIn, customerLoggedIn } = useStore();
  const cachedOrder = orders.find((o) => o.id === id);
  const [fetchedOrder, setFetchedOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(!cachedOrder);

  useEffect(() => {
    if (!cachedOrder) {
      fetch(`/api/orders/${encodeURIComponent(id)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.order) setFetchedOrder(d.order);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [cachedOrder, id]);

  const order = cachedOrder ?? fetchedOrder;

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold text-[#1F1D1B]">
          {loading ? "Loading GST Tax Invoice..." : "Invoice Not Found or Access Denied"}
        </h1>
        {!loading && (
          <>
            <p className="text-sm text-[#5C554E]">
              Please sign in to the customer account that placed this order or return to your orders list.
            </p>
            <div className="flex justify-center gap-3">
              <Link
                href="/login"
                className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white font-bold text-sm px-5 py-2.5"
              >
                Sign In
              </Link>
              <Link
                href="/account"
                className="rounded-xl border border-[#EEDCC9] bg-white font-bold text-sm px-5 py-2.5 text-[#1F1D1B]"
              >
                My Orders
              </Link>
            </div>
          </>
        )}
      </div>
    );
  }

  const isCancelled = order.status === "Cancelled";
  const isRefunded = order.paymentStatus === "Refunded";
  const isPaid = order.paymentStatus === "Paid";
  const isPending = order.status === "Pending";
  const isInterState = !/^6(0[0-46-9]|[1-4]\d)/.test(String(order.pincode || "").trim());
  const taxable = Math.max(0, order.subtotal - order.discount);
  const effectiveGstPct =
    taxable > 0 && order.gst >= 0
      ? Math.round((order.gst / taxable) * 100)
      : Number(showroom.gstRatePercent ?? 18);
  const halfGstPct =
    Number.isInteger(effectiveGstPct / 2)
      ? String(effectiveGstPct / 2)
      : (effectiveGstPct / 2).toFixed(1);
  const backHref = adminLoggedIn
    ? "/admin/orders"
    : customerLoggedIn
      ? "/account"
      : "/shop";
  const backLabel = adminLoggedIn
    ? "Admin Orders"
    : customerLoggedIn
      ? "My Orders"
      : "Back to Shop";
  const backBorderClass = isCancelled
    ? "border-[#FECACA]"
    : isPending
      ? "border-[#FDE68A]"
      : "border-[#BBF7D0]";

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div
        className={`no-print flex flex-wrap items-center justify-between gap-3 border rounded-2xl p-4 ${
          isCancelled
            ? "bg-[#FEE2E2] border-[#FECACA]"
            : order.status === "Pending"
              ? "bg-[#FEF3C7] border-[#FDE68A]"
              : "bg-[#DCFCE7] border-[#BBF7D0]"
        }`}
      >
        <div className="flex items-center gap-3">
          <CheckCircle2
            className={`w-6 h-6 ${
              isCancelled
                ? "text-[#991B1B]"
                : order.status === "Pending"
                  ? "text-[#92400E]"
                  : "text-[#15803D]"
            }`}
          />
          <div>
            <p
              className={`text-sm font-extrabold ${
                isCancelled
                  ? "text-[#991B1B]"
                  : order.status === "Pending"
                    ? "text-[#92400E]"
                    : "text-[#15803D]"
              }`}
            >
              {isCancelled
                ? `Order Cancelled — ${order.id}`
                : order.status === "Pending"
                  ? `Order Pending — ${order.id}`
                  : `Order ${order.status} — ${order.id}`}
            </p>
            <p
              className={`text-xs ${
                isCancelled
                  ? "text-[#7F1D1D]"
                  : order.status === "Pending"
                    ? "text-[#92400E]"
                    : "text-[#166534]"
              }`}
            >
              {isCancelled
                ? "This order has been cancelled."
                : "Your printable GST Tax Invoice is ready below."}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={backHref}
            className={`inline-flex items-center gap-1 rounded-xl bg-white border ${backBorderClass} px-3.5 py-2 text-xs font-bold text-[#1F1D1B]`}
          >
            <ArrowLeft className="w-3.5 h-3.5" /> {backLabel}
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#15803D] text-white px-4 py-2 text-xs font-bold cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print / Save PDF
          </button>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-[#EEDCC9] p-6 sm:p-10 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-[#EEDCC9]">
          <div className="flex items-center gap-3">
            <BrandLogo className="h-11 w-11" />
            <div>
              <h1 className="font-extrabold text-lg text-[#1F1D1B]">{showroom.brandName}</h1>
              <p className="text-xs text-[#5C554E]">{showroom.address}</p>
              <p className="text-xs text-[#5C554E]">
                GSTIN: <strong>{showroom.gstin}</strong> • PESO: {showroom.pesoLicense}
              </p>
            </div>
          </div>
          <div className="sm:text-right text-xs">
            <p className={`text-base font-extrabold ${isCancelled ? "text-[#991B1B]" : "text-[#C8430A]"}`}>
              {isCancelled ? "CANCELLED ORDER RECEIPT" : "TAX INVOICE"}
            </p>
            <p className="font-bold text-[#1F1D1B] mt-1">Invoice No: {order.id}</p>
            <p className="text-[#5C554E]">Date: {order.date}</p>
            <p className="text-[#5C554E]">
              Payment: {order.paymentMethod} ({order.paymentStatus})
            </p>
            {order.deliverySlot && (
              <p className="text-[#5C554E]">Slot: {order.deliverySlot}</p>
            )}
            {order.razorpayPaymentId && (
              <p className="text-[#5C554E]">Txn ID: {order.razorpayPaymentId}</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs bg-[#FFF7EE] rounded-2xl p-4 border border-[#F3E5D5]">
          <div>
            <p className="font-bold text-[#5C554E] uppercase tracking-wider text-[10px]">
              Billed &amp; Shipped To
            </p>
            <p className="font-extrabold text-sm text-[#1F1D1B] mt-1">{order.customerName}</p>
            <p className="text-[#5C554E] mt-0.5">{order.address}</p>
            <p className="text-[#5C554E]">
              {order.city} – {order.pincode}
            </p>
            <p className="text-[#5C554E]">Phone: {order.customerPhone}</p>
          </div>
          <div className="sm:text-right">
            <p className="font-bold text-[#5C554E] uppercase tracking-wider text-[10px]">
              Fulfillment Status
            </p>
            <p
              className={`font-extrabold text-sm mt-1 ${
                isCancelled
                  ? "text-[#991B1B]"
                  : isPending
                    ? "text-[#92400E]"
                    : "text-[#15803D]"
              }`}
            >
              {order.status}
            </p>
            {order.trackingNumber && (
              <p className="text-[#5C554E] mt-1">Tracking: {order.trackingNumber}</p>
            )}
            {order.cancellationReason && (
              <p className="text-[#991B1B] mt-1">Reason: {order.cancellationReason}</p>
            )}
            <p className="text-[#5C554E] mt-1">HSN Code: 3604 (Pyrotechnic Articles)</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#EEDCC9] text-[#5C554E]">
                <th className="py-2.5 font-bold">SKU</th>
                <th className="py-2.5 font-bold">Product Description</th>
                <th className="py-2.5 font-bold text-right">Qty</th>
                <th className="py-2.5 font-bold text-right">Rate</th>
                <th className="py-2.5 font-bold text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3E5D5]">
              {order.items.map((item, idx) => (
                <tr key={`${item.sku}-${idx}`}>
                  <td className="py-3 font-semibold text-[#5C554E]">{item.sku}</td>
                  <td className="py-3 font-bold text-[#1F1D1B]">{item.name}</td>
                  <td className="py-3 text-right">{item.qty}</td>
                  <td className="py-3 text-right">{formatINR(item.unitPrice)}</td>
                  <td className="py-3 text-right font-bold">
                    {formatINR(item.unitPrice * item.qty)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <div className="w-full sm:w-72 space-y-1.5 text-xs">
            <div className="flex justify-between text-[#5C554E]">
              <span>Subtotal</span>
              <span className="font-bold text-[#1F1D1B]">{formatINR(order.subtotal)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-[#15803D]">
                <span>Festive Discount</span>
                <span className="font-bold">−{formatINR(order.discount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#5C554E]">
              <span>
                {isInterState
                  ? `IGST (${effectiveGstPct}%)`
                  : `CGST (${halfGstPct}%) + SGST (${halfGstPct}%)`}
              </span>
              <span className="font-bold text-[#1F1D1B]">{formatINR(order.gst)}</span>
            </div>
            <div className="flex justify-between text-[#5C554E]">
              <span>Parcel Shipping</span>
              <span className="font-bold text-[#1F1D1B]">
                {order.shipping === 0 ? "FREE" : formatINR(order.shipping)}
              </span>
            </div>
            <div className="flex justify-between pt-2.5 border-t border-[#EEDCC9] text-base font-extrabold text-[#1F1D1B]">
              <span>
                {isCancelled && isRefunded
                  ? "Total Refunded"
                  : isCancelled && isPaid
                    ? "Total Paid (Cancelled)"
                    : isPaid
                      ? "Total Paid"
                      : order.total === 0
                        ? "Total Payable"
                        : `Total Payable (${order.paymentStatus})`}
              </span>
              <span>{formatINR(order.total)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
