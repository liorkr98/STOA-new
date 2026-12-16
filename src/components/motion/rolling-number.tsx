"use client";

import { useState } from "react";
import { cn } from "@/lib/design/cn";

const plain = (n: number) => n.toLocaleString("en-US");

/**
 * A count the reader can move (likes, followers). When it changes, only the
 * characters that changed roll in, up when it grows and down when it shrinks.
 * Never for live prices: they swap without motion (docs/MOTION.md A.4).
 */
export function RollingNumber({
  value,
  format = plain,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const [prev, setPrev] = useState(value);
  const [roll, setRoll] = useState<{ from: string | null; dir: "up" | "down"; n: number }>({
    from: null,
    dir: "up",
    n: 0,
  });
  if (prev !== value) {
    setRoll({ from: format(prev), dir: value > prev ? "up" : "down", n: roll.n + 1 });
    setPrev(value);
  }

  const text = format(value);
  const from = roll.from;
  const sameShape = from !== null && from.length === text.length;
  return (
    <span className={cn("roll-num", className)}>
      {[...text].map((ch, i) => {
        const changed = from !== null && (!sameShape || from[i] !== ch);
        return (
          <span key={changed ? `${roll.n}-${i}` : i} className={changed ? `roll-${roll.dir}` : undefined}>
            {ch}
          </span>
        );
      })}
    </span>
  );
}
