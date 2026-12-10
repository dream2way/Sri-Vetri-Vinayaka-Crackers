"use client";

import React, { useEffect } from "react";
import { useAppStore, type AppStoreState } from "@/store/useAppStore";
import { type Product } from "@/data/store";
import { getEffectiveUnitPrice } from "@/lib/utils";

export interface CartEntry {
  product: Product;
  quantity: number;
  effectiveUnitPrice: number;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    void useAppStore.persist.rehydrate();
    void useAppStore.getState().refreshBootstrap();
  }, []);

  return <>{children}</>;
}

export function useStore() {
  const store: AppStoreState = useAppStore();

  const cart: CartEntry[] = store.cartItems
    .map((ci) => {
      const product = store.products.find(
        (p) => p.id === ci.productId && p.status === "Published"
      );
      if (!product) return null;
      return {
        product,
        quantity: ci.quantity,
        effectiveUnitPrice: getEffectiveUnitPrice(product, ci.quantity),
      };
    })
    .filter((entry): entry is CartEntry => entry !== null);

  const cartCount = cart.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = cart.reduce(
    (acc, item) => acc + item.effectiveUnitPrice * item.quantity,
    0
  );

  return {
    ...store,
    cart,
    cartCount,
    cartSubtotal,
    applyCoupon: (code: string) =>
      store.applyCoupon(
        code,
        cartSubtotal,
        cart.map((c) => ({
          product: { id: c.product.id, categorySlug: c.product.categorySlug },
          lineSubtotal: c.effectiveUnitPrice * c.quantity,
        }))
      ),
  };
}
