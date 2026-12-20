import type { CoverNote } from "@/lib/markets/types";
import type { MarketPeriod } from "@/lib/markets/period";

/** How many winners and how many losers the band shows. */
export const MOVERS_EACH = 5;

const PERIOD_MS: Record<MarketPeriod, number> = {
  "1D": 86_400_000,
  "1W": 7 * 86_400_000,
  "1M": 31 * 86_400_000,
  "1Y": 366 * 86_400_000,
};

/** When the period's move began, counted back from now. */
export function periodStart(period: MarketPeriod, now = Date.now()): number {
  return now - PERIOD_MS[period];
}

/**
 * The biggest risers and fallers by their move over the period. A name with
 * no move known is left out; a flat name is neither.
 */
export function rankMovers<T extends { change: number | null }>(
  rows: T[],
  each = MOVERS_EACH,
): { winners: T[]; losers: T[] } {
  const known = rows.filter((r): r is T & { change: number } => r.change != null && Number.isFinite(r.change));
  const winners = known
    .filter((r) => r.change > 0)
    .sort((a, b) => b.change - a.change)
    .slice(0, each);
  const losers = known
    .filter((r) => r.change < 0)
    .sort((a, b) => a.change - b.change)
    .slice(0, each);
  return { winners, losers };
}

/**
 * Every creator who published on the name before the move began, each once,
 * with their latest such publication, newest first. Any stance counts, and
 * nobody is marked right or wrong.
 */
export function coveredBefore(covers: CoverNote[], start: number): CoverNote[] {
  const seen = new Set<string>();
  const out: CoverNote[] = [];
  const sorted = [...covers].sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  for (const c of sorted) {
    if (Date.parse(c.publishedAt) >= start || seen.has(c.handle)) continue;
    seen.add(c.handle);
    out.push(c);
  }
  return out;
}


/** Videos on these names, in the names' order, at most `max`. */
export function videosFor<T extends { ticker: string }>(videos: T[], tickers: string[], max = 4): T[] {
  const byTicker = new Map(videos.map((v) => [v.ticker.toUpperCase(), v]));
  return tickers.flatMap((t) => byTicker.get(t.toUpperCase()) ?? []).slice(0, max);
}
