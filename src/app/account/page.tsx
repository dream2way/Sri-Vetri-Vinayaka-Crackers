"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LayoutGrid,
  Package,
  MessageSquareText,
  Bookmark,
  MapPin,
  User,
  Shield,
  BookOpen,
  LogOut,
  Plus,
  FileText,
  Trash2,
} from "lucide-react";
import { BrandLogo, ProductMedia } from "@/components/FestiveArtwork";
import { useStore } from "@/context/StoreContext";
import { formatINR } from "@/lib/utils";

type AccountTab =
  | "overview"
  | "orders"
  | "enquiries"
  | "saved"
  | "addresses"
  | "profile"
  | "privacy";

const SIDEBAR_ITEMS: { id: AccountTab; label: string; icon: React.ElementType }[] = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "orders", label: "My Orders", icon: Package },
  { id: "enquiries", label: "My Enquiries", icon: MessageSquareText },
  { id: "saved", label: "Saved Lists & Wishlist", icon: Bookmark },
  { id: "addresses", label: "Delivery Addresses", icon: MapPin },
  { id: "profile", label: "My Profile", icon: User },
  { id: "privacy", label: "Privacy Settings", icon: Shield },
];

export default function CustomerAccountPage() {
  const router = useRouter();
  const {
    showroom,
    orders,
    enquiries,
    products,
    wishlistIds,
    savedLists,
    loadSavedListToEnquiry,
    removeSavedList,
    toggleWishlist,
    addToCart,
    customerProfile,
    updateCustomerProfile,
    logoutCustomer,
    addresses,
    addAddress,
    removeAddress,
    setDefaultAddress,
    toastMessage,
    bootstrapped,
    customerLoggedIn,
  } = useStore();

  const [activeTab, setActiveTab] = useState<AccountTab>("overview");
  const [profileDraft, setProfileDraft] = useState<{
    name?: string;
    phone?: string;
    city?: string;
  }>({});
  const profileName = profileDraft.name ?? customerProfile.name;
  const profilePhone = profileDraft.phone ?? customerProfile.phone;
  const profileCity = profileDraft.city ?? customerProfile.city;

  // Add address form state
  const [newLabel, setNewLabel] = useState("");
  const [newLine, setNewLine] = useState("");
  const [newCity, setNewCity] = useState("");
  const [newPin, setNewPin] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingAddress, setSavingAddress] = useState(false);

  const wishlistedProducts = products.filter(
    (p) => p.status === "Published" && wishlistIds.includes(p.id)
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    try {
      const res = await updateCustomerProfile({
        name: profileName,
        phone: profilePhone,
        city: profileCity,
      });
      if (res.ok) setProfileDraft({});
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLine.trim() || !newCity.trim() || savingAddress) return;
    setSavingAddress(true);
    try {
      const res = await addAddress({
        label: newLabel.trim() || "Home",
        name: customerProfile.name,
        line: newLine.trim(),
        city: newCity.trim(),
        pincode: newPin.trim() || "625001",
        phone: customerProfile.phone,
        isDefault: addresses.length === 0,
      });
      if (res.ok) {
        setNewLabel("");
        setNewLine("");
        setNewCity("");
        setNewPin("");
      }
    } finally {
      setSavingAddress(false);
    }
  };

  if (!bootstrapped) {
    return (
      <div className="min-h-screen bg-[#FFF7EE] flex items-center justify-center p-4">
        <div className="rounded-2xl bg-white border border-[#EEDCC9] px-6 py-4 text-xs font-bold text-[#5C554E]">
          Loading Customer Portal...
        </div>
      </div>
    );
  }

  if (!customerLoggedIn) {
    return (
      <div className="min-h-screen bg-[#FFF7EE] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#EEDCC9] p-8 text-center space-y-4">
          <div className="h-12 w-12 rounded-2xl bg-[#FEF3C7] text-[#92400E] mx-auto flex items-center justify-center">
            <User className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#1F1D1B]">Sign In to Your Account</h1>
          <p className="text-xs text-[#5C554E]">
            Sign in or register to view your Diwali orders, GST invoices, saved lists, and
            addresses.
          </p>
          <div className="flex justify-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white font-bold text-xs px-6 py-3"
            >
              Sign In / Register
            </Link>
            <Link
              href="/shop"
              className="rounded-xl border border-[#EEDCC9] text-[#1F1D1B] font-bold text-xs px-5 py-3"
            >
              Browse Shop
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF7EE] flex flex-col lg:flex-row">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 rounded-xl bg-[#1F1D1B] text-white px-4 py-2.5 text-xs font-semibold shadow-lg">
          {toastMessage}
        </div>
      )}

      <aside className="lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-[#EEDCC9] p-5 flex flex-col justify-between shrink-0">
        <div>
          <div className="flex items-center justify-between gap-2 pb-5 border-b border-[#F3E5D5]">
            <Link href="/" className="flex items-center gap-2.5">
              <BrandLogo className="h-9 w-9" />
              <div>
                <p className="font-extrabold text-xs text-[#1F1D1B] leading-tight">
                  {showroom.brandName}
                </p>
                <p className="text-[11px] text-[#5C554E]">Customer Panel</p>
              </div>
            </Link>
            <div className="flex lg:hidden items-center gap-2">
              <Link
                href="/shop"
                className="rounded-lg border border-[#EEDCC9] px-2.5 py-1.5 text-[11px] font-bold text-[#C8430A]"
              >
                Shop
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await logoutCustomer();
                  router.push("/login");
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EEDCC9] px-2.5 py-1.5 text-[11px] font-bold text-[#5C554E] cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          </div>

          <nav aria-label="Account navigation" className="mt-4 flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {SIDEBAR_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? "bg-[#FEECE2] text-[#C8430A]"
                      : "text-[#5C554E] hover:bg-[#FFF7EE] hover:text-[#1F1D1B]"
                  }`}
                >
                  <item.icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block pt-4 border-t border-[#F3E5D5] space-y-1">
          <Link
            href="/shop"
            className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#C8430A] hover:bg-[#FFF7EE]"
          >
            <BookOpen className="w-4 h-4" /> Browse Shop
          </Link>
          <button
            type="button"
            onClick={async () => {
              await logoutCustomer();
              router.push("/login");
            }}
            className="w-full flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium text-[#5C554E] hover:bg-[#FFF7EE] cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      <main id="main-content" tabIndex={-1} className="flex-1 p-5 sm:p-8 lg:p-10 max-w-6xl space-y-6 focus:outline-none">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1F1D1B]">
              Welcome, {customerProfile.name}
            </h1>
            <p className="text-xs sm:text-sm text-[#5C554E] mt-0.5">
              {customerProfile.city} • Sivakasi E-Commerce &amp; Bulk Enquiry Account
            </p>
          </div>
          <div className="flex gap-2">
            <Link
              href="/shop"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#EEDCC9] bg-white px-4 py-2.5 text-xs font-bold text-[#1F1D1B]"
            >
              Shop Crackers
            </Link>
            <Link
              href="/enquiry"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#C8430A] hover:bg-[#A83607] text-white px-4 py-2.5 text-xs font-bold"
            >
              <Plus className="w-4 h-4" /> New Bulk Enquiry
            </Link>
          </div>
        </div>

        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5">
                <p className="text-xs text-[#5C554E] font-medium">Total Orders</p>
                <p className="text-3xl font-extrabold text-[#1F1D1B] mt-2">{orders.length}</p>
                <p className="text-xs text-[#15803D] font-semibold mt-1">GST Invoices Ready</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5">
                <p className="text-xs text-[#5C554E] font-medium">Submitted Enquiries</p>
                <p className="text-3xl font-extrabold text-[#1F1D1B] mt-2">{enquiries.length}</p>
                <p className="text-xs text-[#15803D] font-semibold mt-1">Synced with Showroom</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5">
                <p className="text-xs text-[#5C554E] font-medium">Saved Lists &amp; Wishlist</p>
                <p className="text-3xl font-extrabold text-[#1F1D1B] mt-2">
                  {savedLists.length} Lists / {wishlistedProducts.length} Items
                </p>
                <p className="text-xs text-[#5C554E] mt-1">Ready to reorder</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#EEDCC9] p-5">
                <p className="text-xs text-[#5C554E] font-medium">WhatsApp Contact</p>
                <p className="text-lg font-extrabold text-[#1F1D1B] mt-2">
                  {customerProfile.phone}
                </p>
                <p className="text-xs text-[#15803D] font-semibold mt-1">
                  {customerProfile.whatsappConsent ? "Consent Active" : "Muted"}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-base text-[#1F1D1B]">Recent Orders</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("orders")}
                  className="text-xs font-bold text-[#C8430A] hover:underline cursor-pointer"
                >
                  View All
                </button>
              </div>
              {orders.length === 0 ? (
                <div className="rounded-xl bg-[#FFF7EE] border border-[#F3E5D5] p-6 text-center text-xs text-[#5C554E]">
                  No orders placed yet.{" "}
                  <Link href="/shop" className="font-bold text-[#C8430A] hover:underline">
                    Browse crackers
                  </Link>{" "}
                  to start your first order.
                </div>
              ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#F3E5D5] text-[#5C554E]">
                      <th className="py-2.5 font-semibold">Order ID</th>
                      <th className="py-2.5 font-semibold">Date</th>
                      <th className="py-2.5 font-semibold">Total</th>
                      <th className="py-2.5 font-semibold">Status</th>
                      <th className="py-2.5 font-semibold text-right">Invoice</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F3E5D5]">
                    {orders.slice(0, 4).map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-3 font-bold text-[#1F1D1B]">{ord.id}</td>
                        <td className="py-3 text-[#5C554E]">{ord.date}</td>
                        <td className="py-3 font-bold text-[#1F1D1B]">{formatINR(ord.total)}</td>
                        <td className="py-3">
                          <span className="rounded-full bg-[#FEF3C7] text-[#92400E] px-2.5 py-0.5 font-bold">
                            {ord.status}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          <Link
                            href={`/orders/${ord.id}/invoice`}
                            className="inline-flex items-center gap-1 font-bold text-[#C8430A] hover:underline"
                          >
                            <FileText className="w-3.5 h-3.5" /> GST Invoice
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "orders" && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#EEDCC9] p-8 text-center space-y-3">
                <p className="font-bold text-sm text-[#1F1D1B]">No orders placed yet</p>
                <p className="text-xs text-[#5C554E]">
                  Your completed orders and GST invoices will appear here.
                </p>
                <Link
                  href="/shop"
                  className="inline-block rounded-xl bg-[#C8430A] text-white font-bold text-xs px-5 py-2.5"
                >
                  Shop Crackers
                </Link>
              </div>
            ) : (
            orders.map((ord) => {
              const steps = ["Confirmed", "Packed", "Dispatched", "Delivered"];
              const currentIdx = Math.max(0, steps.indexOf(ord.status));
              return (
                <div
                  key={ord.id}
                  className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-extrabold text-base text-[#1F1D1B]">{ord.id}</p>
                      <p className="text-xs text-[#5C554E]">
                        Placed {ord.date} • {ord.paymentMethod} ({ord.paymentStatus})
                        {ord.trackingNumber ? ` • Tracking: ${ord.trackingNumber}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-extrabold text-base text-[#1F1D1B]">
                        {formatINR(ord.total)}
                      </span>
                      <Link
                        href={`/orders/${ord.id}/invoice`}
                        className="rounded-xl bg-[#C8430A] text-white px-3.5 py-2 text-xs font-bold"
                      >
                        View GST Invoice
                      </Link>
                    </div>
                  </div>

                  {ord.status === "Cancelled" ? (
                    <div className="pt-2">
                      <span className="inline-flex items-center rounded-full bg-[#B91C1C]/10 px-3 py-1 text-xs font-bold text-[#B91C1C]">
                        Order Cancelled
                      </span>
                    </div>
                  ) : ord.status === "Pending" ? (
                    <div className="pt-2">
                      <span className="inline-flex items-center rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-bold text-[#92400E]">
                        Awaiting Payment Confirmation
                      </span>
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 gap-2 pt-2">
                      {steps.map((step, idx) => (
                        <div key={step} className="space-y-1">
                          <div
                            className={`h-2 rounded-full ${
                              idx <= currentIdx ? "bg-[#15803D]" : "bg-[#F3E5D5]"
                            }`}
                          />
                          <p
                            className={`text-[11px] font-bold ${
                              idx <= currentIdx ? "text-[#15803D]" : "text-[#8C8278]"
                            }`}
                          >
                            {step}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
            )}
          </div>
        )}

        {activeTab === "enquiries" && (
          <div className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4">
            <h2 className="font-extrabold text-base">My Submitted Enquiries</h2>
            {enquiries.length === 0 ? (
              <p className="text-xs text-[#5C554E]">
                No enquiries submitted yet.{" "}
                <Link href="/enquiry" className="font-bold text-[#C8430A] hover:underline">
                  Create a Bulk Enquiry
                </Link>
                .
              </p>
            ) : (
            enquiries.map((enq) => (
              <div
                key={enq.id}
                className="rounded-2xl border border-[#F3E5D5] bg-[#FFF7EE] p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-sm text-[#1F1D1B]">{enq.id}</span>
                  <span className="rounded-full bg-[#FEF3C7] text-[#92400E] px-2.5 py-0.5 text-xs font-bold">
                    {enq.status}
                  </span>
                </div>
                <p className="text-xs text-[#5C554E]">{enq.itemsSummary}</p>
                {enq.staffNote && (
                  <p className="text-xs text-[#15803D] font-semibold">
                    Showroom Note: {enq.staffNote}
                  </p>
                )}
              </div>
            ))
            )}
          </div>
        )}

        {activeTab === "saved" && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-[#EEDCC9] p-6 space-y-4">
              <h2 className="font-extrabold text-base text-[#1F1D1B]">Saved Bulk Enquiry Lists</h2>
              {savedLists.length === 0 ? (
                <p className="text-xs text-[#5C554E]">
                  No saved enquiry lists yet. Add items on the{" "}
                  <Link href="/enquiry" className="font-bold text-[#C8430A] hover:underline">
                    Bulk Enquiry
                  </Link>{" "}
                  page and save them for quick reordering.
                </p>
              ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedLists.map((list) => (
                  <div
                    key={list.id}
                    className="rounded-2xl border border-[#F3E5D5] bg-[#FFF7EE] p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="font-bold text-sm text-[#1F1D1B]">{list.name}</p>
                      <p className="text-xs text-[#5C554E]">
                        {list.productIds.length} products • Saved {list.date}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          loadSavedListToEnquiry(list.id);
                          router.push("/enquiry");
                        }}
                        className="rounded-xl bg-[#C8430A] text-white px-3 py-2 text-xs font-bold cursor-pointer"
                      >
                        Open List
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${list.name}`}
                        onClick={() => void removeSavedList(list.id)}
                        className="h-8 w-8 rounded-lg border border-[#EEDCC9] bg-white flex items-center justify-center text-[#8C8278] hover:text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              )}
            </div>

            <div className="space-y-3">
              <h2 className="font-extrabold text-base text-[#1F1D1B]">
                Wishlisted Products ({wishlistedProducts.length})
              </h2>
              {wishlistedProducts.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#EEDCC9] p-6 text-xs text-[#5C554E]">
                  No wishlisted products yet. Tap the heart icon on any product in the{" "}
                  <Link href="/shop" className="font-bold text-[#C8430A] hover:underline">
                    catalogue
                  </Link>{" "}
                  to save it here.
                </div>
              ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {wishlistedProducts.map((p) => (
                  <div
                    key={p.id}
                    className="bg-white rounded-2xl border border-[#EEDCC9] p-4 space-y-3"
                  >
                    <div className="aspect-[16/10] rounded-xl overflow-hidden border border-[#F3E5D5]">
                      <ProductMedia product={p} />
                    </div>
                    <div>
                      <p className="font-bold text-sm text-[#1F1D1B]">{p.name}</p>
                      <p className="text-xs text-[#5C554E]">
                        {p.sku} • {formatINR(p.price)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={p.stock === 0}
                        onClick={() => addToCart(p.id, 1)}
                        className="flex-1 rounded-xl bg-[#C8430A] text-white font-bold text-xs py-2.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {p.stock === 0 ? "Out of Stock" : "Move to Cart"}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleWishlist(p.id)}
                        className="rounded-xl border border-[#EEDCC9] px-3 text-xs font-bold text-[#5C554E] cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              )}
            </div>
          </div>
        )}

        {activeTab === "addresses" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className={`bg-white rounded-2xl border p-5 space-y-2 ${
                    addr.isDefault ? "border-[#C8430A]" : "border-[#EEDCC9]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        addr.isDefault
                          ? "bg-[#FEECE2] text-[#C8430A]"
                          : "bg-[#FDF4EA] text-[#5C554E]"
                      }`}
                    >
                      {addr.isDefault ? "Default Address" : addr.label}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${addr.label} address`}
                      onClick={() => removeAddress(addr.id)}
                      className="text-[#8C8278] hover:text-[#991B1B]"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="font-extrabold text-sm text-[#1F1D1B]">{addr.name}</p>
                  <p className="text-xs text-[#5C554E]">
                    {addr.line}, {addr.city} {addr.pincode}
                  </p>
                  {!addr.isDefault && (
                    <button
                      type="button"
                      onClick={() => setDefaultAddress(addr.id)}
                      className="text-xs font-bold text-[#C8430A] hover:underline cursor-pointer"
                    >
                      Set as Default
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddAddress}
              className="bg-white rounded-2xl border border-[#EEDCC9] p-6 max-w-xl space-y-3"
            >
              <h2 className="font-extrabold text-sm text-[#1F1D1B]">Add New Delivery Address</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  aria-label="Address label"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Label (e.g., Parents Home)"
                  className="rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                />
                <input
                  required
                  aria-label="City"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="City"
                  className="rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  aria-label="Street address"
                  value={newLine}
                  onChange={(e) => setNewLine(e.target.value)}
                  placeholder="Street / Door No."
                  className="sm:col-span-2 rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                />
                <input
                  required
                  aria-label="Pincode"
                  maxLength={6}
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="Pincode"
                  className="rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                disabled={savingAddress}
                className="rounded-xl bg-[#C8430A] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 cursor-pointer"
              >
                {savingAddress ? "Saving..." : "Save Address"}
              </button>
            </form>
          </div>
        )}

        {activeTab === "profile" && (
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-2xl border border-[#EEDCC9] p-6 max-w-xl space-y-4"
          >
            <h2 className="font-extrabold text-base">My Profile</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-bold mb-1">Full Name</label>
                <input
                  id="prof-name"
                  value={profileName}
                  onChange={(e) => setProfileDraft((d) => ({ ...d, name: e.target.value }))}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                />
              </div>
              <div>
                <label htmlFor="prof-phone" className="block text-xs font-bold mb-1">WhatsApp Mobile</label>
                <input
                  id="prof-phone"
                  value={profilePhone}
                  onChange={(e) => setProfileDraft((d) => ({ ...d, phone: e.target.value }))}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-email" className="block text-xs font-bold mb-1">
                  Email Address (Login ID)
                </label>
                <input
                  id="prof-email"
                  value={customerProfile.email}
                  readOnly
                  aria-readonly="true"
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE]/60 px-3 py-2.5 text-sm text-[#5C554E] cursor-not-allowed"
                />
              </div>
              <div>
                <label htmlFor="prof-city" className="block text-xs font-bold mb-1">City</label>
                <input
                  id="prof-city"
                  value={profileCity}
                  onChange={(e) => setProfileDraft((d) => ({ ...d, city: e.target.value }))}
                  className="w-full rounded-xl border border-[#EEDCC9] bg-[#FFF7EE] px-3 py-2.5 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-xl bg-[#C8430A] disabled:opacity-50 text-white font-bold text-xs px-5 py-2.5 cursor-pointer"
            >
              {savingProfile ? "Saving..." : "Save Profile"}
            </button>
          </form>
        )}

        {activeTab === "privacy" && (
          <div className="bg-white rounded-2xl border border-[#EEDCC9] p-6 max-w-xl space-y-4">
            <h2 className="font-extrabold text-base">Communication &amp; Privacy Settings</h2>
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#FFF7EE] border border-[#F3E5D5] cursor-pointer">
              <div>
                <p className="text-xs font-bold text-[#1F1D1B]">
                  WhatsApp Enquiry &amp; Dispatch Updates
                </p>
                <p className="text-[11px] text-[#5C554E]">
                  Receive bulk quote replies and parcel tracking links on WhatsApp.
                </p>
              </div>
              <input
                type="checkbox"
                checked={customerProfile.whatsappConsent}
                onChange={(e) =>
                  updateCustomerProfile({ whatsappConsent: e.target.checked })
                }
                className="accent-[#C8430A] h-4 w-4"
              />
            </label>
            <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#FFF7EE] border border-[#F3E5D5] cursor-pointer">
              <div>
                <p className="text-xs font-bold text-[#1F1D1B]">Festive Season Offer Alerts</p>
                <p className="text-[11px] text-[#5C554E]">
                  Early-bird Sivakasi discount announcements before Diwali.
                </p>
              </div>
              <input
                type="checkbox"
                checked={customerProfile.offerAlerts}
                onChange={(e) => updateCustomerProfile({ offerAlerts: e.target.checked })}
                className="accent-[#C8430A] h-4 w-4"
              />
            </label>
          </div>
        )}
      </main>
    </div>
  );
}
