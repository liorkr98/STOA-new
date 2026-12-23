/**
 * The one market-context tag a Today post can carry beside its ticker, from
 * the stock's own numbers (Bar, 2026-12-23): earnings coming up, a big move
 * today, a price near its one-year high or low, or a place in the Stoa ETF.
 * About the stock, never about the analysts: nothing here counts stances.
 */

export type ContextQuote = {
  price: number | null;
  changePercent?: number | null;
  fiftyTwoWeekHigh?: number | null;
  fiftyTwoWeekLow?: number | null;
  /** ISO time of the next earnings report, when the provider carries it. */
  earningsAt?: string | null;
};

/** A move this size or bigger, either way, is a big move. */
export const BIG_MOVE_PCT = 4;
/** Within this share of the one-year high or low counts as near it. */
export const NEAR_EXTREME = 0.02;
/** Earnings this many days out or fewer are soon. */
export const EARNINGS_SOON_DAYS = 7;

function marketDay(t: number): number {
  const d = new Date(t).toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  return Date.parse(`${d}T00:00:00Z`) / 86_400_000;
}

export function earningsLabel(earningsAt: string | null | undefined, now: number): string | null {
  const t = earningsAt ? Date.parse(earningsAt) : NaN;
  if (!Number.isFinite(t)) return null;
  const days = marketDay(t) - marketDay(now);
  if (days < 0 || days > EARNINGS_SOON_DAYS) return null;
  if (days === 0) return "Earnings today";
  if (days === 1) return "Earnings tomorrow";
  return `Earnings in ${days} days`;
}

export function contextTag(quote: ContextQuote | undefined, inEtf: boolean, now: number): string | null {
  if (quote) {
    const earnings = earningsLabel(quote.earningsAt, now);
    if (earnings) return earnings;
    const pct = quote.changePercent;
    if (typeof pct === "number" && Number.isFinite(pct) && Math.abs(pct) >= BIG_MOVE_PCT) {
      return `${pct >= 0 ? "Up" : "Down"} ${Math.round(Math.abs(pct))}% today`;
    }
    const { price, fiftyTwoWeekHigh: high, fiftyTwoWeekLow: low } = quote;
    if (price != null && price > 0) {
      if (high != null && high > 0 && price >= high * (1 - NEAR_EXTREME)) return "Near 1-year high";
      if (low != null && low > 0 && price <= low * (1 + NEAR_EXTREME)) return "Near 1-year low";
    }
  }
  return inEtf ? "In the Stoa ETF" : null;
}
