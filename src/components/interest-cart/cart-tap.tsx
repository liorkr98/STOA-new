"use client";

import dynamic from "next/dynamic";
import { createContext, type ReactNode } from "react";
import { useInterestCart } from "@/components/interest-cart/gate";
import type { CartTapPublication } from "@/lib/interest-cart/types";

export type CartTapProps = {
  ticker: string;
  /** 18 in rows, 16 over video, never under 14. */
  size?: number;
  className?: string;
  /**
   * The publication this control sits on (a Feed card, a report, a Today
   * story), saved with the tap for "Where you saw it". Leave it out beside a
   * ticker alone; inside a <CartTapSource> it comes from there.
   */
  from?: CartTapPublication | null;
  /** On a playing video: its current second, read at the moment of the tap. */
  moment?: () => number | null;
};

/** Every tap inside it was made on this publication (the report page, around its header and body). */
export const CartTapSourceContext = createContext<CartTapPublication | null>(null);

export function CartTapSource({ from, children }: { from: CartTapPublication | null; children: ReactNode }) {
  return <CartTapSourceContext.Provider value={from}>{children}</CartTapSourceContext.Provider>;
}

const CartTapImpl = dynamic(() => import("@/components/interest-cart/cart-tap-impl"), { ssr: false });

/**
 * The reader's bull and bear for one ticker (cart-tap-impl.tsx). Renders
 * nothing, and loads nothing, unless the Interest Cart is on for this reader:
 * no element, no gap, no hidden control.
 */
export function CartTap(props: CartTapProps) {
  return useInterestCart() ? <CartTapImpl {...props} /> : null;
}
