import "server-only";

import { cachedPage } from "@/lib/cache/page";
import { getProfilesByIds } from "@/lib/db/profiles";
import { listPublishedStancesSince, type PublishedStance } from "@/lib/db/reports";
import { listTickerRows } from "@/lib/db/tickers";
import { getQuotesBatch } from "@/lib/engine/market";
import { getCandles, getCandlesBetween } from "@/lib/engine/market/candles";
import { UNIVERSE } from "@/lib/universe";
import {
  METHOD,
  buildBasket,
  creatorShares,
  eligible,
  freshness,
  rebalanceDates,
  scoreStocks,
  type Basket,
  type EtfVote,
  type StockInfo,
} from "@/lib/stoa-etf/method";
import { closeOn, dailyLevels, valueOf, weightsOf } from "@/lib/stoa-etf/level";
import { SHOWCASE_UNTIL_ELIGIBLE, showcaseTickers, showcaseVotes } from "@/lib/stoa-etf/showcase";
import type {
  StoaEtf,
  StoaEtfCreator,
  StoaEtfHolding,
  StoaEtfMover,
  StoaEtfMoverStance,
  StoaEtfPoint,
  StoaEtfSummary,
} from "@/lib/stoa-etf/types";
import type { Candle } from "@/lib/market/candle-types";
import type { Direction, Profile } from "@/lib/types";
import { companyName } from "@/lib/format";

/** The showcase index started at 100 on this day. */
export const ETF_START = new Date(Date.UTC(2026, 9, 1));

const DAY_MS = 86_400_000;

const dateKey = (unixSeconds: number) => new Date(unixSeconds * 1000).toISOString().slice(0, 10);

function toVotes(stances: PublishedStance[]): EtfVote[] {
  return stances.map((s) => ({
    ticker: s.ticker,
    creatorId: s.authorId,
    direction: s.stance,
    publishedAt: s.publishedAt,
    reportId: s.reportId,
    showcase: false,
  }));
}

type Decision = { at: Date; basket: Basket; showcase: boolean };

/**
 * One decision per month. Real stances count first; the showcase list joins
 * them only while real stances alone qualify too few stocks.
 */
function decide(real: EtfVote[], info: (t: string) => StockInfo, asOf: Date): Decision[] {
  const out: Decision[] = [];
  let previous: string[] = [];
  for (const at of rebalanceDates(ETF_START, asOf)) {
    const realEligible = eligible(scoreStocks(real, at), info).length;
    const showcase = realEligible < SHOWCASE_UNTIL_ELIGIBLE;
    const votes = showcase ? [...real, ...showcaseVotes(at)] : real;
    const basket = buildBasket(votes, at, info, previous);
    previous = basket.lines.map((l) => l.ticker);
    out.push({ at, basket, showcase });
  }
  return out;
}

async function compute(): Promise<StoaEtf | null> {
  const now = new Date();
  const stances = await listPublishedStancesSince(
    new Date(ETF_START.getTime() - METHOD.freshDays * DAY_MS).toISOString(),
  );
  const real = toVotes(stances);

  const candidates = [...new Set([...real.map((v) => v.ticker), ...showcaseTickers(), METHOD.benchmark])];
  const rows = await listTickerRows(candidates);
  const rowBy = new Map(rows.map((r) => [r.symbol.toUpperCase(), r]));
  const uniBy = new Map(UNIVERSE.map((u) => [u.ticker, u]));
  const info = (t: string): StockInfo => ({
    sector: uniBy.get(t)?.sector ?? rowBy.get(t)?.sector ?? "Other",
    marketCap: rowBy.get(t)?.market_cap ?? null,
  });
  const nameOf = (t: string) =>
    t === METHOD.benchmark ? "S&P 500 fund" : companyName(uniBy.get(t)?.name ?? rowBy.get(t)?.name ?? t);

  const decisions = decide(real, info, now);
  if (decisions.length === 0) return null;

  const held = [...new Set(decisions.flatMap((d) => [...weightsOf(d.basket).keys()]).concat(METHOD.benchmark))];

  // Daily closes since just before the start.
  const from = new Date(ETF_START.getTime() - 10 * DAY_MS).toISOString();
  const daily = await Promise.all(held.map((t) => getCandlesBetween(t, from, now.toISOString())));
  const closes = new Map<string, Map<string, number>>();
  held.forEach((t, i) => closes.set(t, new Map(daily[i]!.map((c) => [dateKey(c.time), c.close]))));
  const days = [...new Set(daily.flatMap((bars) => bars.map((b) => dateKey(b.time))))].sort();
  if (days.length === 0) return null;

  const { levels, shares } = dailyLevels(decisions, closes, days);
  const history: StoaEtfPoint[] = levels.map((l) => ({ time: Date.parse(`${l.day}T21:00:00Z`) / 1000, value: l.value }));

  const current = decisions[decisions.length - 1]!;
  const lastIdx = days.length - 1;
  const quotes = await getQuotesBatch([...shares.keys()], { fetchBenchmark: false });
  const lastClose = (t: string) => closeOn(closes.get(t), days, lastIdx);
  const live = (t: string) => quotes.get(t)?.price ?? lastClose(t);
  const prev = (t: string) => {
    const q = quotes.get(t);
    if (q?.previousClose) return q.previousClose;
    if (q?.price != null && q.changePercent != null) return q.price / (1 + q.changePercent / 100);
    return lastClose(t);
  };

  const levelNow = valueOf(shares, live);
  const levelPrev = valueOf(shares, prev);
  if (!(levelNow > 0) || !(levelPrev > 0)) return null;

  const weightsNow = weightsOf(current.basket);
  const holdings: StoaEtfHolding[] = [...shares.keys()]
    .map((t) => {
      const p = live(t);
      const pc = prev(t);
      const n = shares.get(t) ?? 0;
      return {
        ticker: t,
        name: nameOf(t),
        weight: p ? (n * p) / levelNow : (weightsNow.get(t) ?? 0),
        dayPct: p && pc ? ((p - pc) / pc) * 100 : null,
        points: p && pc ? n * (p - pc) : 0,
        benchmark: t === METHOD.benchmark,
      };
    })
    .sort((a, b) => Number(a.benchmark) - Number(b.benchmark) || b.weight - a.weight);

  const movers: StoaEtfMover[] = holdings
    .filter((h) => !h.benchmark && h.dayPct != null && Math.abs(h.points) > 1e-6)
    .sort((a, b) => Math.abs(b.points) - Math.abs(a.points))
    .slice(0, 4)
    .map(({ ticker, name, dayPct, points }) => ({ ticker, name, dayPct: dayPct!, points }));

  // Today's path.
  const stocks = [...shares.keys()];
  const intraBars = await Promise.all(stocks.map((t) => getCandles(t, "1D")));
  const session = latestSession(intraBars);
  const intraday: StoaEtfPoint[] = [];
  if (session) {
    const times = [...new Set(intraBars.flatMap((bars) => bars.filter((b) => dateKey(b.time) === session).map((b) => b.time)))].sort((a, b) => a - b);
    const lastSeen = new Map(stocks.map((t) => [t, prev(t)]));
    const byTime = stocks.map((_, i) => new Map(intraBars[i]!.map((b) => [b.time, b.close])));
    for (const time of times) {
      stocks.forEach((t, i) => {
        const c = byTime[i]!.get(time);
        if (c != null) lastSeen.set(t, c);
      });
      intraday.push({ time, value: valueOf(shares, (t) => lastSeen.get(t) ?? null) });
    }
  }

  const titles = new Map(stances.map((s) => [s.reportId, s.title]));
  const { creators, moverStances, creatorsCounted } = await creatorsFor(real, current, movers, now, titles);

  const nextRebalance = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  return {
    asOf: now.toISOString(),
    startDate: ETF_START.toISOString(),
    level: levelNow,
    previousClose: levelPrev,
    change: levelNow - levelPrev,
    changePct: ((levelNow - levelPrev) / levelPrev) * 100,
    sinceStartPct: ((levelNow - METHOD.base) / METHOD.base) * 100,
    showcase: current.showcase,
    lastRebalance: current.at.toISOString(),
    nextRebalance: nextRebalance.toISOString(),
    holdings,
    stockCount: holdings.filter((h) => !h.benchmark).length,
    movers,
    moverStances,
    creators,
    creatorsCounted,
    intraday: intraday.length >= 2 ? [{ time: intraday[0]!.time - 300, value: levelPrev }, ...intraday] : [],
    history: [...history.filter((p) => p.time < Date.now() / 1000 - 3600), { time: Math.floor(Date.now() / 1000), value: levelNow }],
  };
}

function latestSession(bars: Candle[][]): string | null {
  let last = 0;
  for (const b of bars) for (const c of b) last = Math.max(last, c.time);
  return last ? dateKey(last) : null;
}

/**
 * The people behind the basket. `creators` are the real creators whose
 * stances carry the most of the current basket's weight, most first; the
 * share is used to order them and is never shown. Showcase votes take their
 * part of each stock's weight but never name anyone.
 */
async function creatorsFor(
  real: EtfVote[],
  current: Decision,
  movers: StoaEtfMover[],
  now: Date,
  titles: Map<string, string | null>,
) {
  const heldTickers = new Set(current.basket.lines.map((l) => l.ticker));
  const latest = new Map<string, EtfVote>();
  for (const v of real) {
    const key = `${v.creatorId}\u0000${v.ticker}`;
    const prev = latest.get(key);
    if (!prev || Date.parse(prev.publishedAt) < Date.parse(v.publishedAt)) latest.set(key, v);
  }
  const live = [...latest.values()].filter(
    (v) =>
      v.direction !== "hold" &&
      heldTickers.has(v.ticker) &&
      freshness((now.getTime() - Date.parse(v.publishedAt)) / DAY_MS) > 0,
  );
  live.sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

  const counted = current.showcase ? [...real, ...showcaseVotes(current.at)] : real;
  const shares = creatorShares(counted, current.at, current.basket);
  const ids = [...new Set(live.map((v) => v.creatorId))];
  const shapers = ids
    .filter((id) => (shares.get(id) ?? 0) > 0)
    .sort((a, b) => (shares.get(b) ?? 0) - (shares.get(a) ?? 0));
  const profiles = await getProfilesByIds(ids);
  const byId = new Map<string, Profile>(profiles.map((p) => [p.id, p]));
  const person = (id: string) => {
    const p = byId.get(id);
    return p ? { handle: p.handle, name: p.display_name, avatarUrl: p.avatar_url } : null;
  };

  const creators: StoaEtfCreator[] = [];
  for (const id of shapers) {
    const who = person(id);
    if (!who) continue;
    const stances = live
      .filter((v) => v.creatorId === id)
      .map((v) => ({ ticker: v.ticker, direction: v.direction as Exclude<Direction, "hold"> }));
    creators.push({ ...who, stances });
    if (creators.length >= 6) break;
  }

  const moverStances: StoaEtfMoverStance[] = movers.flatMap((m) => {
    const v = live.find((x) => x.ticker === m.ticker && x.reportId);
    const who = v ? person(v.creatorId) : null;
    return v && who
      ? [
          {
            ticker: m.ticker,
            direction: v.direction as Exclude<Direction, "hold">,
            reportId: v.reportId!,
            title: titles.get(v.reportId!) ?? null,
            creator: who,
          },
        ]
      : [];
  });

  return { creators, moverStances, creatorsCounted: ids.filter((id) => byId.has(id)).length };
}

/** The whole page's payload, shared by every reader for a minute. */
export function getStoaEtf(): Promise<StoaEtf | null> {
  return cachedPage("stoa-etf:v1", 60, async () => {
    try {
      return await compute();
    } catch {
      return null;
    }
  });
}

export async function getStoaEtfSummary(): Promise<StoaEtfSummary | null> {
  const etf = await getStoaEtf();
  return etf ? { level: etf.level, change: etf.change, changePct: etf.changePct } : null;
}
