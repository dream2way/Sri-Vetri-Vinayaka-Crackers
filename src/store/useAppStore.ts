"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import {
  PRODUCTS,
  CATEGORIES,
  SHOWROOM,
  INITIAL_COUPONS,
  type Product,
  type ProductReview,
  type Category,
  type OrderRecord,
  type EnquiryRecord,
  type CustomerRecord,
  type CouponRecord,
  type StoreSliderBanner,
} from "@/data/store";
import { isCouponRedeemableNow } from "@/lib/utils";

export interface SavedEnquiryList {
  id: string;
  name: string;
  date: string;
  productIds: string[];
}

export interface CustomerAddress {
  id: string;
  label: string;
  name: string;
  line: string;
  city: string;
  pincode: string;
  phone: string;
  isDefault: boolean;
}

export interface CustomerProfile {
  name: string;
  email: string;
  phone: string;
  city: string;
  whatsappConsent: boolean;
  offerAlerts: boolean;
}

export interface AdminActivityItem {
  id: string;
  title: string;
  by: string;
  time: string;
  dotColor: string;
}

export interface ShowroomConfig {
  brandName: string;
  shortName: string;
  address: string;
  phone: string;
  whatsappNumber: string;
  email: string;
  hours: string;
  gstin: string;
  pesoLicense: string;
  specialOfferEnabled: boolean;
  specialOfferBadge: string;
  specialOfferTitle: string;
  specialOfferSubtitle: string;
  specialOfferImageUrl: string;
  specialOfferCtaText: string;
  specialOfferCtaLink: string;
  minParcelOrder: number;
  freeShippingThreshold: number;
  gstRatePercent: number;
  tnShippingFee: number;
  southIndiaShippingFee: number;
  showPrices: boolean;
  sliders: StoreSliderBanner[];
}

export interface BootstrapPayload {
  session: {
    userId: string;
    email: string;
    name: string;
    role: "CUSTOMER" | "ADMIN";
    staffRole?: "Owner" | "Manager" | "Dispatch Desk" | "Support Staff";
  } | null;
  showroom?: ShowroomConfig & { whatsappClicks?: number };
  categories?: Category[];
  products?: Product[];
  coupons?: CouponRecord[];
  orders?: OrderRecord[];
  enquiries?: EnquiryRecord[];
  customers?: CustomerRecord[];
  adminActivity?: AdminActivityItem[];
  customerProfile?: CustomerProfile | null;
  addresses?: CustomerAddress[];
  savedLists?: SavedEnquiryList[];
}

export interface MutationResult {
  ok: boolean;
  error?: string;
  enquiry?: EnquiryRecord;
  category?: Category;
}

export interface AppStoreState {
  bootstrapped: boolean;
  products: Product[];
  categories: Category[];
  showroom: ShowroomConfig;
  cartItems: { productId: string; quantity: number }[];
  enquiryIds: string[];
  wishlistIds: string[];
  savedLists: SavedEnquiryList[];
  orders: OrderRecord[];
  enquiries: EnquiryRecord[];
  customers: CustomerRecord[];
  coupons: CouponRecord[];
  adminActivity: AdminActivityItem[];
  whatsappClicks: number;

  customerLoggedIn: boolean;
  customerProfile: CustomerProfile;
  addresses: CustomerAddress[];

  adminLoggedIn: boolean;
  adminEmail: string;
  adminRole: string;

  cartOpen: boolean;
  searchOpen: boolean;
  appliedCoupon: string | null;
  pincode: string;
  toastMessage: string | null;

  refreshBootstrap: () => Promise<void>;
  applyBootstrap: (data: BootstrapPayload) => void;

  setCartOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setPincode: (pincode: string) => void;
  showToast: (msg: string) => void;
  trackWhatsappClick: () => void;

  addToCart: (productId: string, qty?: number, openDrawer?: boolean) => void;
  updateCartQty: (productId: string, qty: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  toggleEnquiryItem: (productId: string) => void;
  addToEnquiry: (productId: string) => void;
  removeFromEnquiry: (productId: string) => void;
  clearEnquiry: () => void;
  saveCurrentEnquiryAsList: (name: string) => Promise<void>;
  loadSavedListToEnquiry: (listId: string) => void;
  removeSavedList: (id: string) => Promise<MutationResult>;
  toggleWishlist: (productId: string) => void;
  applyCoupon: (
    code: string,
    subtotal: number,
    cartEntries?: { product: { id: string; categorySlug: string }; lineSubtotal: number }[]
  ) => { ok: boolean; message: string };
  removeCoupon: () => void;
  convertCartToEnquiry: () => void;

  addOrder: (order: OrderRecord) => void;
  updateOrderStatus: (
    id: string,
    status: OrderRecord["status"],
    tracking?: string,
    paymentStatus?: OrderRecord["paymentStatus"],
    cancellationReason?: string,
    extra?: {
      paidAmount?: number;
      customerDetails?: {
        customerName?: string;
        customerPhone?: string;
        customerEmail?: string;
        city?: string;
        address?: string;
        pincode?: string;
        deliverySlot?: string;
      };
    }
  ) => Promise<MutationResult>;
  deleteOrder: (id: string) => Promise<MutationResult>;
  addProductReview: (
    productId: string,
    review: Omit<ProductReview, "id" | "date">
  ) => Promise<MutationResult>;
  deleteProductReview: (productId: string, reviewId: string) => Promise<MutationResult>;

  addEnquiry: (enquiry: EnquiryRecord) => Promise<MutationResult>;
  updateEnquiryStatus: (
    id: string,
    status: EnquiryRecord["status"],
    staffNote?: string
  ) => Promise<MutationResult>;
  deleteEnquiry: (id: string) => Promise<MutationResult>;

  saveProduct: (product: Product) => Promise<MutationResult>;
  setProductStockExact: (id: string, stock: number) => Promise<MutationResult>;
  deleteProduct: (id: string) => Promise<MutationResult>;
  saveCategory: (
    category: Partial<Category> & { name: string; isNew?: boolean }
  ) => Promise<MutationResult>;
  reorderCategories: (orderedSlugs: string[]) => Promise<MutationResult>;
  toggleCategoryActive: (slug: string, active: boolean) => Promise<MutationResult>;
  deleteCategory: (slug: string) => Promise<MutationResult>;
  addCoupon: (coupon: CouponRecord) => Promise<MutationResult>;
  updateCoupon: (coupon: CouponRecord) => Promise<MutationResult>;
  toggleCouponStatus: (code: string) => Promise<MutationResult>;
  deleteCoupon: (code: string) => Promise<MutationResult>;
  updateShowroom: (patch: Partial<ShowroomConfig>) => Promise<MutationResult>;

  logoutCustomer: () => Promise<void>;
  updateCustomerProfile: (patch: Partial<CustomerProfile>) => Promise<MutationResult>;
  addAddress: (address: Omit<CustomerAddress, "id">) => Promise<MutationResult>;
  removeAddress: (id: string) => Promise<MutationResult>;
  setDefaultAddress: (id: string) => Promise<MutationResult>;
  logoutAdmin: () => Promise<void>;
}

async function apiJson<T = Record<string, unknown>>(
  url: string,
  method: string,
  body?: unknown
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) {
      return { ok: false, status: res.status, error: data.error || `Request failed (${res.status})` };
    }
    return { ok: true, status: res.status, data };
  } catch {
    return { ok: false, status: 0, error: "Network error" };
  }
}

export const useAppStore = create<AppStoreState>()(
  persist(
    (set, get) => ({
      bootstrapped: false,
      products: PRODUCTS,
      categories: CATEGORIES,
      showroom: SHOWROOM,
      cartItems: [],
      enquiryIds: [],
      wishlistIds: [],
      savedLists: [],
      orders: [],
      enquiries: [],
      customers: [],
      coupons: INITIAL_COUPONS,
      adminActivity: [],
      whatsappClicks: 0,

      customerLoggedIn: false,
      customerProfile: {
        name: "",
        email: "",
        phone: "",
        city: "",
        whatsappConsent: true,
        offerAlerts: true,
      },
      addresses: [],

      adminLoggedIn: false,
      adminEmail: "",
      adminRole: "",

      cartOpen: false,
      searchOpen: false,
      appliedCoupon: null,
      pincode: "625001",
      toastMessage: null,

      refreshBootstrap: async () => {
        try {
          const res = await fetch("/api/bootstrap", { cache: "no-store" });
          if (!res.ok) {
            set({ bootstrapped: true });
            return;
          }
          const data = (await res.json()) as BootstrapPayload;
          get().applyBootstrap(data);
        } catch {
          set({ bootstrapped: true });
        }
      },

      applyBootstrap: (data) => {
        set((s) => {
          const nextProducts = data.products ?? s.products;
          const publishedMap = new Map(
            nextProducts.filter((p) => p.status === "Published").map((p) => [p.id, p])
          );
          const reconciledCart = data.products
            ? s.cartItems
                .map((ci) => {
                  const prod = publishedMap.get(ci.productId);
                  if (!prod || prod.stock <= 0) return null;
                  return {
                    productId: ci.productId,
                    quantity: Math.min(ci.quantity, prod.stock),
                  };
                })
                .filter((ci): ci is { productId: string; quantity: number } => ci !== null)
            : s.cartItems;
          const reconciledEnquiryIds = data.products
            ? s.enquiryIds.filter((id) => publishedMap.has(id))
            : s.enquiryIds;
          const reconciledWishlistIds = data.products
            ? s.wishlistIds.filter((id) => publishedMap.has(id))
            : s.wishlistIds;
          const nextCoupons = data.coupons ?? s.coupons;
          const reconciledCoupon =
            data.coupons && s.appliedCoupon
              ? nextCoupons.some(
                  (c) => c.code === s.appliedCoupon && c.status === "Active"
                )
                ? s.appliedCoupon
                : null
              : s.appliedCoupon;

          return {
            bootstrapped: true,
            products: nextProducts,
            categories: data.categories ?? s.categories,
            coupons: nextCoupons,
            appliedCoupon: reconciledCoupon,
            cartItems: reconciledCart,
            enquiryIds: reconciledEnquiryIds,
            wishlistIds: reconciledWishlistIds,
            showroom: data.showroom
              ? {
                  brandName: data.showroom.brandName,
                  shortName: data.showroom.shortName,
                  address: data.showroom.address,
                  phone: data.showroom.phone,
                  whatsappNumber: data.showroom.whatsappNumber,
                  email: data.showroom.email,
                  hours: data.showroom.hours,
                  gstin: data.showroom.gstin,
                  pesoLicense: data.showroom.pesoLicense,
                  specialOfferEnabled: Boolean(data.showroom.specialOfferEnabled),
                  specialOfferBadge:
                    data.showroom.specialOfferBadge ?? "Limited Festive Offer",
                  specialOfferTitle:
                    data.showroom.specialOfferTitle ?? "Diwali Mega Combo Offer",
                  specialOfferSubtitle:
                    data.showroom.specialOfferSubtitle ??
                    "Save up to 40% on Sivakasi Family Gift Boxes & Sparkler Combos.",
                  specialOfferImageUrl: data.showroom.specialOfferImageUrl ?? "",
                  specialOfferCtaText:
                    data.showroom.specialOfferCtaText ?? "Shop Offer Now",
                  specialOfferCtaLink: data.showroom.specialOfferCtaLink ?? "/shop",
                  minParcelOrder: Number(data.showroom.minParcelOrder ?? 500),
                  freeShippingThreshold: Number(data.showroom.freeShippingThreshold ?? 2000),
                  gstRatePercent: Number(data.showroom.gstRatePercent ?? 18),
                  tnShippingFee: Number(data.showroom.tnShippingFee ?? 120),
                  southIndiaShippingFee: Number(data.showroom.southIndiaShippingFee ?? 180),
                  showPrices: data.showroom.showPrices !== false,
                  sliders: Array.isArray(data.showroom.sliders) ? data.showroom.sliders : [],
                }
              : s.showroom,
            whatsappClicks: data.showroom?.whatsappClicks ?? s.whatsappClicks,
            customerLoggedIn: data.session?.role === "CUSTOMER",
            adminLoggedIn: data.session?.role === "ADMIN",
            adminEmail: data.session?.role === "ADMIN" ? data.session.email : "",
            adminRole: data.session?.role === "ADMIN" ? (data.session.staffRole || "Owner") : "",
            customerProfile:
              data.session?.role === "CUSTOMER" && data.customerProfile
                ? data.customerProfile
                : {
                    name: "",
                    email: "",
                    phone: "",
                    city: "",
                    whatsappConsent: true,
                    offerAlerts: true,
                  },
            addresses: data.session?.role === "CUSTOMER" ? data.addresses ?? [] : [],
            savedLists:
              data.session?.role === "CUSTOMER"
                ? data.savedLists ?? []
                : data.session
                  ? []
                  : s.savedLists,
            orders: data.session ? data.orders ?? [] : [],
            enquiries: data.session ? data.enquiries ?? [] : [],
            customers: data.session?.role === "ADMIN" ? data.customers ?? [] : [],
            adminActivity:
              data.session?.role === "ADMIN" ? data.adminActivity ?? [] : [],
          };
        });
      },

      setCartOpen: (open) => set({ cartOpen: open }),
      setSearchOpen: (open) => set({ searchOpen: open }),
      setPincode: (pincode) => set({ pincode }),
      showToast: (msg) => {
        set({ toastMessage: msg });
        setTimeout(() => {
          if (get().toastMessage === msg) {
            set({ toastMessage: null });
          }
        }, 3000);
      },
      trackWhatsappClick: () => {
        set((s) => ({ whatsappClicks: s.whatsappClicks + 1 }));
        void apiJson("/api/settings", "POST");
      },

      addToCart: (productId, qty = 1, openDrawer = true) => {
        const product = get().products.find(
          (p) => p.id === productId && p.status === "Published"
        );
        if (!product || product.stock <= 0) {
          get().showToast("This item is currently out of stock");
          return;
        }
        set((s) => {
          const existing = s.cartItems.find((i) => i.productId === productId);
          const nextQty = existing
            ? Math.min(product.stock, existing.quantity + qty)
            : Math.min(product.stock, qty);
          const cartItems = existing
            ? s.cartItems.map((i) => (i.productId === productId ? { ...i, quantity: nextQty } : i))
            : [...s.cartItems, { productId, quantity: nextQty }];
          return { cartItems, cartOpen: openDrawer ? true : s.cartOpen };
        });
        get().showToast(`Added "${product.name}" to cart`);
      },

      updateCartQty: (productId, qty) => {
        if (qty <= 0) {
          get().removeFromCart(productId);
          return;
        }
        const product = get().products.find((p) => p.id === productId);
        const capped = product ? Math.min(product.stock, qty) : qty;
        if (capped <= 0) {
          get().removeFromCart(productId);
          return;
        }
        set((s) => ({
          cartItems: s.cartItems.map((i) =>
            i.productId === productId ? { ...i, quantity: capped } : i
          ),
        }));
      },

      removeFromCart: (productId) =>
        set((s) => ({
          cartItems: s.cartItems.filter((i) => i.productId !== productId),
        })),

      clearCart: () => set({ cartItems: [], appliedCoupon: null }),

      addToEnquiry: (productId) => {
        const product = get().products.find((p) => p.id === productId);
        set((s) => ({
          enquiryIds: s.enquiryIds.includes(productId)
            ? s.enquiryIds
            : [...s.enquiryIds, productId],
        }));
        if (product) get().showToast(`Added "${product.name}" to Bulk Enquiry List`);
      },

      toggleEnquiryItem: (productId) => {
        const exists = get().enquiryIds.includes(productId);
        set((s) => ({
          enquiryIds: exists
            ? s.enquiryIds.filter((id) => id !== productId)
            : [...s.enquiryIds, productId],
        }));
        get().showToast(exists ? "Removed from Bulk Enquiry List" : "Added to Bulk Enquiry List");
      },

      removeFromEnquiry: (productId) =>
        set((s) => ({ enquiryIds: s.enquiryIds.filter((id) => id !== productId) })),

      clearEnquiry: () => set({ enquiryIds: [] }),

      saveCurrentEnquiryAsList: async (name) => {
        const ids = get().enquiryIds;
        const trimmed = name.trim();
        if (!trimmed || ids.length === 0) return;

        if (get().customerLoggedIn) {
          const res = await apiJson<{ list: SavedEnquiryList }>("/api/account", "POST", {
            action: "save_list",
            name: trimmed,
            productIds: ids,
          });
          if (!res.ok || !res.data?.list) {
            get().showToast(res.error || "Failed to save list");
            return;
          }
          set((s) => ({ savedLists: [res.data!.list, ...s.savedLists] }));
          get().showToast(`Saved list "${res.data.list.name}"`);
          return;
        }

        const list: SavedEnquiryList = {
          id: `list-${Date.now()}`,
          name: trimmed,
          date: new Date().toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          }),
          productIds: [...ids],
        };
        set((s) => ({ savedLists: [list, ...s.savedLists] }));
        get().showToast(`Saved "${list.name}" locally on this device`);
      },

      loadSavedListToEnquiry: (listId) => {
        const found = get().savedLists.find((l) => l.id === listId);
        if (!found) return;
        const publishedIds = new Set(
          get()
            .products.filter((p) => p.status === "Published")
            .map((p) => p.id)
        );
        const validIds = found.productIds.filter((id) => publishedIds.has(id));
        if (validIds.length === 0) {
          get().showToast(`No active products remaining in "${found.name}"`);
          return;
        }
        set((s) => ({
          enquiryIds: Array.from(new Set([...s.enquiryIds, ...validIds])),
        }));
        get().showToast(`Loaded "${found.name}" into Bulk Enquiry List`);
      },

      removeSavedList: async (id) => {
        if (get().customerLoggedIn) {
          const res = await apiJson(`/api/account?listId=${encodeURIComponent(id)}`, "DELETE");
          if (!res.ok) {
            get().showToast(res.error || "Failed to remove saved list");
            return { ok: false, error: res.error };
          }
        }
        set((s) => ({ savedLists: s.savedLists.filter((l) => l.id !== id) }));
        get().showToast("Saved list removed");
        return { ok: true };
      },

      toggleWishlist: (productId) => {
        const exists = get().wishlistIds.includes(productId);
        set((s) => ({
          wishlistIds: exists
            ? s.wishlistIds.filter((id) => id !== productId)
            : [...s.wishlistIds, productId],
        }));
        get().showToast(exists ? "Removed from Saved Wishlist" : "Saved to Wishlist");
      },

      applyCoupon: (code, subtotal, cartEntries) => {
        const normalized = code.trim().toUpperCase();
        const found = get().coupons.find((c) => c.code === normalized);
        if (!found || !isCouponRedeemableNow(found)) {
          return {
            ok: false,
            message: "Invalid, expired, or fully redeemed coupon code.",
          };
        }
        const scopedProducts = found.applicableProductIds ?? [];
        const scopedCats = found.applicableCategorySlugs ?? [];
        const hasScope = scopedProducts.length > 0 || scopedCats.length > 0;
        const eligibleSubtotal =
          hasScope && cartEntries
            ? cartEntries.reduce((sum, e) => {
                const match =
                  scopedProducts.includes(e.product.id) ||
                  scopedCats.includes(e.product.categorySlug);
                return match ? sum + e.lineSubtotal : sum;
              }, 0)
            : subtotal;

        if (hasScope && eligibleSubtotal <= 0) {
          return {
            ok: false,
            message: `Coupon ${found.code} only applies to specific products or categories not currently in your cart.`,
          };
        }
        if (eligibleSubtotal < found.minOrder) {
          return {
            ok: false,
            message: `Minimum eligible order ₹${found.minOrder} required for ${found.code}.`,
          };
        }
        set({ appliedCoupon: found.code });
        get().showToast(`Coupon ${found.code} applied!`);
        return { ok: true, message: `Applied ${found.code}` };
      },

      removeCoupon: () => set({ appliedCoupon: null }),

      convertCartToEnquiry: () => {
        const ids = get().cartItems.map((i) => i.productId);
        set((s) => ({
          enquiryIds: Array.from(new Set([...s.enquiryIds, ...ids])),
          cartOpen: false,
        }));
        get().showToast("Cart items copied to Bulk Enquiry List");
      },

      addOrder: (order) => {
        const appliedCode = get().appliedCoupon;
        set((s) => ({
          orders: [order, ...s.orders],
          products: s.products.map((p) => {
            const orderedItem = order.items.find((it) => it.sku === p.sku);
            if (!orderedItem) return p;
            return { ...p, stock: Math.max(0, p.stock - orderedItem.qty) };
          }),
          coupons:
            appliedCode && order.discount > 0
              ? s.coupons.map((c) => (c.code === appliedCode ? { ...c, uses: c.uses + 1 } : c))
              : s.coupons,
        }));
      },

      updateOrderStatus: async (
        id,
        status,
        tracking,
        paymentStatus,
        cancellationReason,
        extra
      ) => {
        const res = await apiJson<{ order: OrderRecord }>(
          `/api/orders/${encodeURIComponent(id)}`,
          "PATCH",
          {
            status,
            trackingNumber: tracking,
            ...(paymentStatus ? { paymentStatus } : {}),
            ...(cancellationReason !== undefined ? { cancellationReason } : {}),
            ...(extra?.paidAmount !== undefined ? { paidAmount: extra.paidAmount } : {}),
            ...(extra?.customerDetails ? { customerDetails: extra.customerDetails } : {}),
          }
        );
        if (!res.ok || !res.data?.order) {
          get().showToast(res.error || "Failed to update order");
          return { ok: false, error: res.error };
        }
        set((s) => ({
          orders: s.orders.map((o) => (o.id === id ? res.data!.order : o)),
        }));
        void get().refreshBootstrap();
        get().showToast(`Order ${id} updated to ${status}`);
        return { ok: true };
      },

      deleteOrder: async (id) => {
        const res = await apiJson(`/api/orders/${encodeURIComponent(id)}`, "DELETE");
        if (!res.ok) {
          get().showToast(res.error || "Failed to delete order");
          return { ok: false, error: res.error };
        }
        set((s) => ({
          orders: s.orders.filter((o) => o.id !== id),
        }));
        void get().refreshBootstrap();
        get().showToast(`Deleted order ${id}`);
        return { ok: true };
      },

      addProductReview: async (productId, review) => {
        const res = await apiJson<{
          review: ProductReview;
          rating: number;
          reviewCount: number;
        }>("/api/reviews", "POST", { productId, ...review });
        if (!res.ok || !res.data?.review) {
          get().showToast(res.error || "Failed to submit review");
          return { ok: false, error: res.error };
        }
        const { review: savedReview, rating, reviewCount } = res.data;
        set((s) => ({
          products: s.products.map((p) => {
            if (p.id !== productId) return p;
            return {
              ...p,
              reviews: [savedReview, ...p.reviews],
              reviewCount,
              rating,
            };
          }),
        }));
        get().showToast("Thank you! Your product review has been posted.");
        return { ok: true };
      },

      deleteProductReview: async (productId, reviewId) => {
        const res = await apiJson<{ rating: number; reviewCount: number }>(
          `/api/reviews?productId=${encodeURIComponent(productId)}&reviewId=${encodeURIComponent(reviewId)}`,
          "DELETE"
        );
        if (!res.ok) {
          get().showToast(res.error || "Failed to remove review");
          return { ok: false, error: res.error };
        }
        set((s) => ({
          products: s.products.map((p) => {
            if (p.id !== productId) return p;
            return {
              ...p,
              reviews: p.reviews.filter((r) => r.id !== reviewId),
              rating: res.data?.rating ?? p.rating,
              reviewCount: res.data?.reviewCount ?? Math.max(0, p.reviewCount - 1),
            };
          }),
        }));
        void get().refreshBootstrap();
        get().showToast("Product review removed");
        return { ok: true };
      },

      addEnquiry: async (enquiry) => {
        const res = await apiJson<{ enquiry: EnquiryRecord }>(
          "/api/enquiries",
          "POST",
          enquiry
        );
        if (!res.ok || !res.data?.enquiry) {
          get().showToast(res.error || "Failed to submit enquiry");
          return { ok: false, error: res.error };
        }
        set((s) => ({ enquiries: [res.data!.enquiry, ...s.enquiries] }));
        return { ok: true, enquiry: res.data.enquiry };
      },

      updateEnquiryStatus: async (id, status, staffNote) => {
        const res = await apiJson<{ enquiry: EnquiryRecord }>(
          `/api/enquiries/${encodeURIComponent(id)}`,
          "PATCH",
          { status, staffNote }
        );
        if (!res.ok || !res.data?.enquiry) {
          get().showToast(res.error || "Failed to update enquiry");
          return { ok: false, error: res.error };
        }
        set((s) => ({
          enquiries: s.enquiries.map((e) => (e.id === id ? res.data!.enquiry : e)),
        }));
        void get().refreshBootstrap();
        get().showToast(`Enquiry ${id} updated to ${status}`);
        return { ok: true };
      },

      deleteEnquiry: async (id) => {
        const res = await apiJson(`/api/enquiries/${encodeURIComponent(id)}`, "DELETE");
        if (!res.ok) {
          get().showToast(res.error || "Failed to delete enquiry");
          return { ok: false, error: res.error };
        }
        set((s) => ({
          enquiries: s.enquiries.filter((e) => e.id !== id),
        }));
        void get().refreshBootstrap();
        get().showToast(`Deleted enquiry ${id}`);
        return { ok: true };
      },

      saveProduct: async (product) => {
        const res = await apiJson<{ product: Product }>("/api/products", "POST", product);
        if (!res.ok || !res.data?.product) {
          get().showToast(res.error || "Failed to save product");
          return { ok: false, error: res.error };
        }
        const saved = res.data.product;
        set((s) => {
          const exists = s.products.some((p) => p.id === saved.id);
          return {
            products: exists
              ? s.products.map((p) => (p.id === saved.id ? saved : p))
              : [...s.products, saved],
          };
        });
        void get().refreshBootstrap();
        get().showToast(`Saved "${saved.name}"`);
        return { ok: true };
      },

      setProductStockExact: async (id, stock) => {
        const nextStock = Math.max(0, Math.floor(stock));
        const res = await apiJson("/api/products", "PATCH", {
          ids: [id],
          action: "set_stock",
          stock: nextStock,
        });
        if (!res.ok) {
          get().showToast(res.error || "Failed to update stock");
          return { ok: false, error: res.error };
        }
        set((s) => ({
          products: s.products.map((p) => (p.id === id ? { ...p, stock: nextStock } : p)),
        }));
        void get().refreshBootstrap();
        get().showToast(`Stock updated to ${nextStock} boxes`);
        return { ok: true };
      },

      deleteProduct: async (id) => {
        const res = await apiJson(`/api/products/${encodeURIComponent(id)}`, "DELETE");
        if (!res.ok) {
          get().showToast(res.error || "Failed to delete product");
          return { ok: false, error: res.error };
        }
        set((s) => ({
          products: s.products.filter((p) => p.id !== id),
          cartItems: s.cartItems.filter((c) => c.productId !== id),
          enquiryIds: s.enquiryIds.filter((eid) => eid !== id),
          wishlistIds: s.wishlistIds.filter((wid) => wid !== id),
        }));
        void get().refreshBootstrap();
        get().showToast("Product deleted");
        return { ok: true };
      },

      saveCategory: async (category) => {
        const res = await apiJson<{ category: Category }>("/api/categories", "POST", category);
        if (!res.ok || !res.data?.category) {
          get().showToast(res.error || "Failed to save category");
          return { ok: false, error: res.error };
        }
        const saved = res.data.category;
        set((s) => {
          const exists = s.categories.some((c) => c.slug === saved.slug);
          return {
            categories: exists
              ? s.categories.map((c) => (c.slug === saved.slug ? saved : c))
              : [...s.categories, saved],
            products: s.products.map((p) =>
              p.categorySlug === saved.slug
                ? { ...p, categoryName: saved.name }
                : p
            ),
          };
        });
        void get().refreshBootstrap();
        get().showToast(`Saved category "${saved.name}"`);
        return { ok: true, category: saved };
      },

      reorderCategories: async (orderedSlugs) => {
        const res = await apiJson("/api/categories", "PATCH", { order: orderedSlugs });
        if (!res.ok) {
          get().showToast(res.error || "Failed to reorder categories");
          return { ok: false, error: res.error };
        }
        const rank = new Map(orderedSlugs.map((slug, idx) => [slug, idx]));
        set((s) => ({
          categories: [...s.categories]
            .map((c) => ({ ...c, sortOrder: rank.get(c.slug) ?? c.sortOrder }))
            .sort((a, b) => (a.sortOrder ?? 9999) - (b.sortOrder ?? 9999)),
        }));
        void get().refreshBootstrap();
        get().showToast("Category display order saved");
        return { ok: true };
      },

      toggleCategoryActive: async (slug, active) => {
        const res = await apiJson<{ category: Category }>("/api/categories", "PATCH", {
          slug,
          active,
        });
        if (!res.ok || !res.data?.category) {
          get().showToast(res.error || "Failed to update category status");
          return { ok: false, error: res.error };
        }
        set((s) => ({
          categories: s.categories.map((c) => (c.slug === slug ? res.data!.category : c)),
        }));
        void get().refreshBootstrap();
        get().showToast(`Category ${active ? "activated" : "disabled"}`);
        return { ok: true, category: res.data.category };
      },

      deleteCategory: async (slug) => {
        const res = await apiJson(`/api/categories?slug=${encodeURIComponent(slug)}`, "DELETE");
        if (!res.ok) {
          get().showToast(res.error || "Failed to delete category");
          return { ok: false, error: res.error };
        }
        set((s) => ({
          categories: s.categories.filter((c) => c.slug !== slug),
        }));
        get().showToast("Category removed");
        return { ok: true };
      },

      addCoupon: async (coupon) => {
        const res = await apiJson<{ coupon: CouponRecord }>("/api/coupons", "POST", coupon);
        if (!res.ok || !res.data?.coupon) {
          get().showToast(res.error || "Failed to create coupon");
          return { ok: false, error: res.error };
        }
        set((s) => ({ coupons: [res.data!.coupon, ...s.coupons] }));
        void get().refreshBootstrap();
        get().showToast(`Coupon ${res.data.coupon.code} created`);
        return { ok: true };
      },

      updateCoupon: async (coupon) => {
        const res = await apiJson<{ coupon: CouponRecord }>("/api/coupons", "PUT", coupon);
        if (!res.ok || !res.data?.coupon) {
          get().showToast(res.error || "Failed to update coupon");
          return { ok: false, error: res.error };
        }
        const updated = res.data.coupon;
        set((s) => ({
          coupons: s.coupons.map((c) => (c.code === updated.code ? updated : c)),
          appliedCoupon:
            updated.status !== "Active" && s.appliedCoupon === updated.code
              ? null
              : s.appliedCoupon,
        }));
        void get().refreshBootstrap();
        get().showToast(`Updated coupon ${updated.code}`);
        return { ok: true };
      },

      toggleCouponStatus: async (code) => {
        const res = await apiJson<{ coupon: CouponRecord }>("/api/coupons", "PATCH", { code });
        if (!res.ok || !res.data?.coupon) {
          get().showToast(res.error || "Failed to toggle coupon");
          return { ok: false, error: res.error };
        }
        set((s) => ({
          coupons: s.coupons.map((c) => (c.code === code ? res.data!.coupon : c)),
          appliedCoupon:
            res.data!.coupon.status !== "Active" && s.appliedCoupon === code
              ? null
              : s.appliedCoupon,
        }));
        void get().refreshBootstrap();
        get().showToast(`Coupon ${code} is now ${res.data.coupon.status}`);
        return { ok: true };
      },

      deleteCoupon: async (code) => {
        const res = await apiJson(`/api/coupons?code=${encodeURIComponent(code)}`, "DELETE");
        if (!res.ok) {
          get().showToast(res.error || "Failed to delete coupon");
          return { ok: false, error: res.error };
        }
        set((s) => ({
          coupons: s.coupons.filter((c) => c.code !== code),
          appliedCoupon: s.appliedCoupon === code ? null : s.appliedCoupon,
        }));
        void get().refreshBootstrap();
        get().showToast(`Deleted coupon ${code}`);
        return { ok: true };
      },

      updateShowroom: async (patch) => {
        const res = await apiJson<{ showroom: ShowroomConfig }>("/api/settings", "PATCH", patch);
        if (!res.ok || !res.data?.showroom) {
          get().showToast(res.error || "Failed to save showroom settings");
          return { ok: false, error: res.error };
        }
        const sw = res.data.showroom;
        set({
          showroom: {
            brandName: sw.brandName,
            shortName: sw.shortName,
            address: sw.address,
            phone: sw.phone,
            whatsappNumber: sw.whatsappNumber,
            email: sw.email,
            hours: sw.hours,
            gstin: sw.gstin,
            pesoLicense: sw.pesoLicense,
            specialOfferEnabled: Boolean(sw.specialOfferEnabled),
            specialOfferBadge: sw.specialOfferBadge || "Limited Festive Offer",
            specialOfferTitle: sw.specialOfferTitle || "Diwali Mega Combo Offer",
            specialOfferSubtitle: sw.specialOfferSubtitle || "",
            specialOfferImageUrl: sw.specialOfferImageUrl || "",
            specialOfferCtaText: sw.specialOfferCtaText || "Shop Offer Now",
            specialOfferCtaLink: sw.specialOfferCtaLink || "/shop",
            minParcelOrder: Number(sw.minParcelOrder ?? 500),
            freeShippingThreshold: Number(sw.freeShippingThreshold ?? 2000),
            gstRatePercent: Number(sw.gstRatePercent ?? 18),
            tnShippingFee: Number(sw.tnShippingFee ?? 120),
            southIndiaShippingFee: Number(sw.southIndiaShippingFee ?? 180),
            showPrices: sw.showPrices !== false,
            sliders: Array.isArray(sw.sliders) ? sw.sliders : [],
          },
        });
        void get().refreshBootstrap();
        get().showToast("Showroom settings saved");
        return { ok: true };
      },

      logoutCustomer: async () => {
        await apiJson("/api/auth/customer", "DELETE");
        set({
          customerLoggedIn: false,
          customerProfile: {
            name: "",
            email: "",
            phone: "",
            city: "",
            whatsappConsent: true,
            offerAlerts: true,
          },
          addresses: [],
          savedLists: [],
          orders: [],
          enquiries: [],
        });
        get().showToast("Signed out");
      },

      updateCustomerProfile: async (patch) => {
        const res = await apiJson<{ profile: CustomerProfile }>("/api/account", "PATCH", patch);
        if (!res.ok || !res.data?.profile) {
          get().showToast(res.error || "Failed to update profile");
          return { ok: false, error: res.error };
        }
        set({ customerProfile: res.data.profile });
        get().showToast("Profile updated");
        return { ok: true };
      },

      addAddress: async (address) => {
        const res = await apiJson<{ address: CustomerAddress }>("/api/account", "POST", {
          action: "add_address",
          address,
        });
        if (!res.ok || !res.data?.address) {
          get().showToast(res.error || "Failed to add delivery address");
          return { ok: false, error: res.error };
        }
        const created = res.data.address;
        set((s) => ({
          addresses: created.isDefault
            ? [created, ...s.addresses.map((a) => ({ ...a, isDefault: false }))]
            : [...s.addresses, created],
        }));
        get().showToast("Delivery address added");
        return { ok: true };
      },

      removeAddress: async (id) => {
        const res = await apiJson(`/api/account?addressId=${encodeURIComponent(id)}`, "DELETE");
        if (!res.ok) {
          get().showToast(res.error || "Failed to remove address");
          return { ok: false, error: res.error };
        }
        set((s) => {
          const remaining = s.addresses.filter((a) => a.id !== id);
          if (remaining.length > 0 && !remaining.some((a) => a.isDefault)) {
            remaining[0] = { ...remaining[0], isDefault: true };
          }
          return { addresses: remaining };
        });
        get().showToast("Address removed");
        return { ok: true };
      },

      setDefaultAddress: async (id) => {
        const res = await apiJson("/api/account", "POST", {
          action: "set_default_address",
          id,
        });
        if (!res.ok) {
          get().showToast(res.error || "Failed to update default address");
          return { ok: false, error: res.error };
        }
        set((s) => ({
          addresses: s.addresses.map((a) => ({ ...a, isDefault: a.id === id })),
        }));
        get().showToast("Default delivery address updated");
        return { ok: true };
      },

      logoutAdmin: async () => {
        await apiJson("/api/auth/admin", "DELETE");
        set((s) => ({
          adminLoggedIn: false,
          adminEmail: "",
          adminRole: "",
          products: s.products.filter((p) => p.status === "Published"),
          coupons: s.coupons.filter((c) => c.status === "Active"),
          orders: [],
          enquiries: [],
          customers: [],
          adminActivity: [],
        }));
        get().showToast("Signed out of Admin Console");
      },
    }),
    {
      name: "svv-crackers-client-v3",
      storage: createJSONStorage(() =>
        typeof window !== "undefined"
          ? window.localStorage
          : {
              getItem: () => null,
              setItem: () => {},
              removeItem: () => {},
            }
      ),
      skipHydration: true,
      partialize: (state) => ({
        cartItems: state.cartItems,
        enquiryIds: state.enquiryIds,
        wishlistIds: state.wishlistIds,
        savedLists: state.customerLoggedIn ? [] : state.savedLists,
        appliedCoupon: state.appliedCoupon,
        pincode: state.pincode,
      }),
    }
  )
);
