import type { Candle } from "@/lib/market/candle-types";

/** The page-wide time switch on Markets. Every move on the page follows it. */
export type MarketPeriod = "1D" | "1W" | "1M" | "1Y";

export const MARKET_PERIODS: {
  key: MarketPeriod;
  label: string;
  words: string;
}[] = [
  { key: "1D", label: "Today", words: "today" },
  { key: "1W", label: "Week", words: "over the past week" },
  { key: "1M", label: "Month", words: "over the past month" },
  { key: "1Y", label: "Year", words: "over the past year" },
];

export function isMarketPeriod(value: unknown): value is MarketPeriod {
  return MARKET_PERIODS.some((p) => p.key === value);
}

export function periodWords(period: MarketPeriod): string {
  return MARKET_PERIODS.find((p) => p.key === period)?.words ?? "today";
}

/** How far a move has to go before its wash is at full strength. */
export function periodScale(period: MarketPeriod): number {
  return { "1D": 3, "1W": 6, "1M": 10, "1Y": 30 }[period];
}

/** One symbol's move over a period, with a small line of its closes. */
export interface PeriodMove {
  /** Null on Today: the day change comes from the live quote instead. */
  changePercent: number | null;
  spark: number[];
}

/** Evenly thins a series to at most `points` values, always keeping the last. */
export function thin(values: number[], points = 24): number[] {
  if (values.length <= points) return values;
  const out: number[] = [];
  const step = (values.length - 1) / (points - 1);
  for (let i = 0; i < points; i++) out.push(values[Math.round(i * step)]);
  return out;
}

/** The bars of the latest session only, for Today's line. */
export function lastSession(candles: Candle[]): Candle[] {
  if (candles.length === 0) return candles;
  const day = new Date(candles[candles.length - 1].time * 1000).toISOString().slice(0, 10);
  return candles.filter((c) => new Date(c.time * 1000).toISOString().slice(0, 10) === day);
}

/** SVG polyline points for a line drawn inside a w by h box. */
export function sparkPoints(values: number[], w: number, h: number, pad = 1.5): string {
  if (values.length < 2) return "";
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const dx = w / (values.length - 1);
  return values
    .map((v, i) => `${(i * dx).toFixed(1)},${(pad + (1 - (v - min) / span) * (h - pad * 2)).toFixed(1)}`)
    .join(" ");
}

/**
 * An equal-weight basket line from its members' lines: each is turned into
 * its move from its own first point, the lines are aligned at their ends,
 * and the moves are averaged. Prices only, never stances.
 */
export function basketLine(lines: number[][]): number[] {
  const usable = lines.filter((l) => l.length >= 2 && l[0] !== 0);
  if (usable.length === 0) return [];
  const n = Math.min(...usable.map((l) => l.length));
  const out: number[] = [];
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (const l of usable) {
      const tail = l.slice(l.length - n);
      sum += (tail[i] / tail[0] - 1) * 100;
    }
    out.push(sum / usable.length);
  }
  return out;
}

/** Equal-weight average of the known moves; null when none is known. */
export function basketChange(changes: (number | null)[]): number | null {
  const known = changes.filter((c): c is number => c != null);
  if (known.length === 0) return null;
  return known.reduce((a, c) => a + c, 0) / known.length;
}
