import { price } from "@/lib/format";

export function levelLabel(n: number): string {
  return price(n);
}

/** "▲ 0.84%" or "▼ 1.20%": the glyph carries the direction for readers who cannot see colour. */
export function movePct(pct: number): string {
  return `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct).toFixed(2)}%`;
}

/** "+0.38 pts" with a true minus sign. */
export function points(n: number): string {
  return `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(2)} pts`;
}

export function dayPct(n: number | null): string {
  if (n == null) return "–";
  return `${n >= 0 ? "+" : "−"}${Math.abs(n).toFixed(1)}%`;
}

export function moveClass(n: number | null): string {
  if (n == null) return "text-text-mute";
  return n >= 0 ? "text-gain" : "text-loss";
}

export const ETF_HREF = "/markets/stoa-etf";
