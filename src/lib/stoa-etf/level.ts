/**
 * Pricing the index: pure arithmetic over closes, kept apart from the data
 * fetching so it can be tested. Each month's basket is bought at the last
 * close before its date with the index's value at that moment, and held as a
 * fixed number of shares until the next one.
 */
import { METHOD, type Basket } from "@/lib/stoa-etf/method";

export type Shares = Map<string, number>;
export type PriceOf = (ticker: string) => number | null;

/** Target weights, with the benchmark share as a line of its own. */
export function weightsOf(basket: Basket): Map<string, number> {
  const w = new Map(basket.lines.map((l) => [l.ticker, l.weight]));
  if (basket.benchmarkWeight > 1e-9) {
    w.set(METHOD.benchmark, (w.get(METHOD.benchmark) ?? 0) + basket.benchmarkWeight);
  }
  return w;
}

/** Buy the weights with `level`. A line with no price goes to the benchmark rather than vanishing. */
export function reshare(level: number, weights: Map<string, number>, price: PriceOf): Shares {
  const shares: Shares = new Map();
  let unpriced = 0;
  for (const [t, w] of weights) {
    const p = price(t);
    if (p && p > 0) shares.set(t, (level * w) / p);
    else unpriced += w;
  }
  if (unpriced > 0) {
    const p = price(METHOD.benchmark);
    if (p && p > 0) shares.set(METHOD.benchmark, (shares.get(METHOD.benchmark) ?? 0) + (level * unpriced) / p);
  }
  return shares;
}

export function valueOf(shares: Shares, price: PriceOf): number {
  let v = 0;
  for (const [t, n] of shares) v += n * (price(t) ?? 0);
  return v;
}

/** The close on day `i`, carried forward over a day the stock did not trade. */
export function closeOn(series: Map<string, number> | undefined, days: string[], i: number): number | null {
  if (!series) return null;
  for (let j = i; j >= 0; j--) {
    const v = series.get(days[j]!);
    if (v != null) return v;
  }
  return null;
}

/**
 * The daily level from the first decision on. `days` are sorted YYYY-MM-DD
 * trading days, `closes` each ticker's close by day, and each decision is
 * dated; it trades at the last close strictly before its date.
 */
export function dailyLevels(
  decisions: { at: Date; basket: Basket }[],
  closes: Map<string, Map<string, number>>,
  days: string[],
): { levels: { day: string; value: number }[]; shares: Shares } {
  const exec = decisions.map((d) => {
    const key = d.at.toISOString().slice(0, 10);
    let idx = -1;
    days.forEach((day, i) => {
      if (day < key) idx = i;
    });
    return idx;
  });
  const levels: { day: string; value: number }[] = [];
  let shares: Shares = new Map();
  if (decisions.length === 0 || days.length === 0) return { levels, shares };

  const start = Math.max(0, exec[0]!);
  for (let i = start; i < days.length; i++) {
    const price: PriceOf = (t) => closeOn(closes.get(t), days, i);
    let level: number;
    if (i === start) {
      level = METHOD.base;
      shares = reshare(level, weightsOf(decisions[0]!.basket), price);
    } else {
      level = valueOf(shares, price);
    }
    levels.push({ day: days[i]!, value: level });
    for (let k = 1; k < decisions.length; k++) {
      if (exec[k] === i) shares = reshare(level, weightsOf(decisions[k]!.basket), price);
    }
  }
  return { levels, shares };
}
