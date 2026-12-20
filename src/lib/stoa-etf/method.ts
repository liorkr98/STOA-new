/**
 * The Stoa ETF's rules, as pure functions. They follow the method document
 * ("Stoa ETF: How the Algorithm Works", draft v1) in the parts a showcase can
 * run today:
 *
 * - One creator, one vote per stock: only a creator's latest stance on a
 *   stock counts, and a hold counts as no vote.
 * - Freshness: full weight when posted, half at 45 days, none at 90.
 * - A stock needs live stances from at least 3 different creators, and a
 *   market value above about $2B where the value is known.
 * - Net score is the long weight minus the short weight. The fund is
 *   long-only, so only a positive net score can be held.
 * - The top stocks by net score are held, sized by score, at most 5% each
 *   and 25% per sector. Whatever the caps leave unfilled sits in an S&P 500
 *   fund instead of forcing weak picks.
 * - Rebalanced monthly, with a buffer: a holding leaves only once it falls
 *   well out of the top.
 *
 * Creator skill and conviction are 1 for everyone here. The document's
 * skill measure needs a history of measured stances, and conviction needs a
 * transcript reader; neither runs in the showcase, so every creator starts
 * at the neutral weight the document gives a newcomer.
 */
import type { Direction } from "@/lib/types";

export const METHOD = {
  /** A stance fades to nothing over this many days. */
  freshDays: 90,
  minCreators: 3,
  /** Market value floor in dollars, applied only where the value is known. */
  liquidityFloor: 2_000_000_000,
  maxHoldings: 30,
  /** A holding stays while it ranks inside this many eligible stocks. */
  bufferRank: 40,
  stockCap: 0.05,
  sectorCap: 0.25,
  /** Where the unfilled part sits. */
  benchmark: "SPY",
  /** The level the index started at. */
  base: 100,
} as const;

export type EtfVote = {
  ticker: string;
  creatorId: string;
  direction: Direction;
  publishedAt: string;
  /** The publication carrying the stance; null for a showcase vote. */
  reportId: string | null;
  /** True for the fixed showcase list that tops the basket up while Stoa is young. */
  showcase: boolean;
};

export type StockInfo = { sector: string; marketCap: number | null };

export type StockScore = {
  ticker: string;
  net: number;
  /** Creators with a live long or short stance on the stock. */
  creators: number;
};

export type BasketLine = { ticker: string; weight: number; sector: string };

export type Basket = {
  /** Stock lines, largest weight first. */
  lines: BasketLine[];
  /** The share held in the benchmark fund, 0 to 1. */
  benchmarkWeight: number;
};

const DAY_MS = 86_400_000;

export function freshness(ageDays: number): number {
  if (!Number.isFinite(ageDays) || ageDays < 0) return 0;
  return Math.max(0, 1 - ageDays / METHOD.freshDays);
}

/** Net score per stock from the votes cast on or before `asOf`. */
export function scoreStocks(votes: EtfVote[], asOf: Date): StockScore[] {
  const latest = new Map<string, EtfVote>();
  const cutoff = asOf.getTime();
  for (const v of votes) {
    const at = Date.parse(v.publishedAt);
    if (!Number.isFinite(at) || at > cutoff) continue;
    const key = `${v.creatorId}\u0000${v.ticker.toUpperCase()}`;
    const prev = latest.get(key);
    if (!prev || Date.parse(prev.publishedAt) < at) latest.set(key, v);
  }

  const byStock = new Map<string, { net: number; creators: number }>();
  for (const v of latest.values()) {
    if (v.direction === "hold") continue;
    const fresh = freshness((cutoff - Date.parse(v.publishedAt)) / DAY_MS);
    if (fresh <= 0) continue;
    const ticker = v.ticker.toUpperCase();
    const s = byStock.get(ticker) ?? { net: 0, creators: 0 };
    s.net += v.direction === "long" ? fresh : -fresh;
    s.creators += 1;
    byStock.set(ticker, s);
  }

  return [...byStock.entries()]
    .map(([ticker, s]) => ({ ticker, net: s.net, creators: s.creators }))
    .sort((a, b) => b.net - a.net || a.ticker.localeCompare(b.ticker));
}

/** Stocks the fund may hold, strongest net score first. */
export function eligible(scores: StockScore[], info: (ticker: string) => StockInfo): StockScore[] {
  return scores.filter((s) => {
    if (s.net <= 0 || s.creators < METHOD.minCreators) return false;
    const cap = info(s.ticker).marketCap;
    return cap == null || cap >= METHOD.liquidityFloor;
  });
}

/**
 * Which stocks are held: the strongest first, but a current holding keeps its
 * place while it still ranks inside the buffer.
 */
export function pickHoldings(ranked: StockScore[], previous: string[] = []): StockScore[] {
  const kept = ranked.filter((s, i) => i < METHOD.bufferRank && previous.includes(s.ticker));
  const picked = new Map(kept.slice(0, METHOD.maxHoldings).map((s) => [s.ticker, s]));
  for (const s of ranked) {
    if (picked.size >= METHOD.maxHoldings) break;
    if (!picked.has(s.ticker)) picked.set(s.ticker, s);
  }
  return [...picked.values()].sort((a, b) => b.net - a.net || a.ticker.localeCompare(b.ticker));
}

/**
 * Size by net score with a cap per stock and per sector. Weight a cap cuts is
 * handed to the lines still under their caps, in proportion to their scores;
 * what no line can take goes to the benchmark.
 */
export function sizeBasket(held: StockScore[], info: (ticker: string) => StockInfo): Basket {
  const lines = held.map((s) => ({ ticker: s.ticker, score: s.net, sector: info(s.ticker).sector, weight: 0 }));
  if (lines.length === 0) return { lines: [], benchmarkWeight: 1 };

  const frozen = new Set<string>();
  let remaining = 1;
  for (let round = 0; round < 50 && remaining > 1e-9; round++) {
    const open = lines.filter((l) => !frozen.has(l.ticker));
    if (open.length === 0) break;
    const scoreSum = open.reduce((a, l) => a + l.score, 0);
    if (scoreSum <= 0) break;
    for (const l of open) l.weight += (remaining * l.score) / scoreSum;

    remaining = 0;
    for (const l of open) {
      if (l.weight > METHOD.stockCap) {
        remaining += l.weight - METHOD.stockCap;
        l.weight = METHOD.stockCap;
        frozen.add(l.ticker);
      }
    }
    const sectors = new Map<string, typeof lines>();
    for (const l of lines) sectors.set(l.sector, [...(sectors.get(l.sector) ?? []), l]);
    for (const members of sectors.values()) {
      const total = members.reduce((a, l) => a + l.weight, 0);
      if (total > METHOD.sectorCap + 1e-12) {
        const scale = METHOD.sectorCap / total;
        for (const l of members) {
          remaining += l.weight * (1 - scale);
          l.weight *= scale;
          frozen.add(l.ticker);
        }
      } else if (Math.abs(total - METHOD.sectorCap) < 1e-12) {
        for (const l of members) frozen.add(l.ticker);
      }
    }
  }

  const invested = lines.reduce((a, l) => a + l.weight, 0);
  return {
    lines: lines
      .map(({ ticker, weight, sector }) => ({ ticker, weight, sector }))
      .sort((a, b) => b.weight - a.weight || a.ticker.localeCompare(b.ticker)),
    benchmarkWeight: Math.max(0, 1 - invested),
  };
}

/** The whole monthly decision: score, filter, pick with the buffer, size. */
export function buildBasket(
  votes: EtfVote[],
  asOf: Date,
  info: (ticker: string) => StockInfo,
  previous: string[] = [],
): Basket {
  const ranked = eligible(scoreStocks(votes, asOf), info);
  return sizeBasket(pickHoldings(ranked, previous), info);
}

/** The first day of each month from `start` up to `asOf`, as UTC midnights. */
export function rebalanceDates(start: Date, asOf: Date): Date[] {
  const out: Date[] = [];
  let y = start.getUTCFullYear();
  let m = start.getUTCMonth();
  for (;;) {
    const d = new Date(Date.UTC(y, m, 1));
    if (d.getTime() > asOf.getTime()) break;
    out.push(d);
    m += 1;
    if (m === 12) {
      m = 0;
      y += 1;
    }
  }
  return out;
}

/**
 * How much of the basket each creator's stances carry. A held stock's weight
 * is split among the creators with a live stance on it, in proportion to each
 * one's signed, fresh vote against the stock's net score, so a long adds to a
 * creator's share and a short takes away. Used only to order the people shown
 * on the page; the figure itself is never shown.
 */
export function creatorShares(votes: EtfVote[], asOf: Date, basket: Basket): Map<string, number> {
  const weight = new Map(basket.lines.map((l) => [l.ticker, l.weight]));
  const cutoff = asOf.getTime();
  const latest = new Map<string, EtfVote>();
  for (const v of votes) {
    const ticker = v.ticker.toUpperCase();
    if (!weight.has(ticker)) continue;
    const at = Date.parse(v.publishedAt);
    if (!Number.isFinite(at) || at > cutoff) continue;
    const key = `${v.creatorId}\u0000${ticker}`;
    const prev = latest.get(key);
    if (!prev || Date.parse(prev.publishedAt) < at) latest.set(key, v);
  }

  const signed = new Map<string, { creatorId: string; ticker: string; value: number }[]>();
  const net = new Map<string, number>();
  for (const v of latest.values()) {
    if (v.direction === "hold") continue;
    const fresh = freshness((cutoff - Date.parse(v.publishedAt)) / DAY_MS);
    if (fresh <= 0) continue;
    const ticker = v.ticker.toUpperCase();
    const value = v.direction === "long" ? fresh : -fresh;
    net.set(ticker, (net.get(ticker) ?? 0) + value);
    signed.set(ticker, [...(signed.get(ticker) ?? []), { creatorId: v.creatorId, ticker, value }]);
  }

  const shares = new Map<string, number>();
  for (const [ticker, list] of signed) {
    const n = net.get(ticker) ?? 0;
    if (n <= 0) continue;
    const w = weight.get(ticker) ?? 0;
    for (const s of list) shares.set(s.creatorId, (shares.get(s.creatorId) ?? 0) + (w * s.value) / n);
  }
  return shares;
}
