"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/design/cn";

/**
 * How many times `value` has changed since mount. Zero means it never has, so
 * a micro-interaction keyed on it plays only after the reader acts, never on
 * mount (docs/MOTION.md law 4). While `armed` is false (state still loading
 * from storage, say) changes are taken in silently.
 */
export function useChangeCount<T>(value: T, armed = true): number {
  const [prev, setPrev] = useState({ value, armed });
  const [count, setCount] = useState(0);
  if (!Object.is(prev.value, value) || prev.armed !== armed) {
    setPrev({ value, armed });
    if (prev.armed && armed && !Object.is(prev.value, value)) setCount(count + 1);
  }
  return count;
}

const KIND = {
  text: "swap-in",
  icon: "icon-swap-in",
  pop: "like-pop",
} as const;

/**
 * Wraps a label or icon that changes with state ("Follow" to "Following", a
 * link icon to a check). When `value` changes the new content rises or scales
 * into place; `play={false}` swaps without motion (unliking, for one).
 */
export function Swap({
  value,
  children,
  kind = "text",
  play = true,
  armed = true,
  className,
}: {
  value: unknown;
  children: ReactNode;
  kind?: keyof typeof KIND;
  play?: boolean;
  armed?: boolean;
  className?: string;
}) {
  const n = useChangeCount(value, armed);
  return (
    <span key={n} className={cn("inline-flex items-center", n > 0 && play && KIND[kind], className)}>
      {children}
    </span>
  );
}
