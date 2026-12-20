/**
 * The Stoa ETF's rules. Run with `npm run test:etf`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  METHOD,
  buildBasket,
  creatorShares,
  freshness,
  pickHoldings,
  rebalanceDates,
  scoreStocks,
  sizeBasket,
  type EtfVote,
  type StockInfo,
} from "@/lib/stoa-etf/method";
import { showcaseVotes } from "@/lib/stoa-etf/showcase";

const asOf = new Date("2026-12-01T00:00:00Z");
const daysAgo = (n: number) => new Date(asOf.getTime() - n * 86_400_000).toISOString();
const vote = (ticker: string, creatorId: string, direction: EtfVote["direction"], age = 5): EtfVote => ({
  ticker,
  creatorId,
  direction,
  publishedAt: daysAgo(age),
  reportId: `${creatorId}-${ticker}`,
  showcase: false,
});
const info = (sector = "Tech", marketCap: number | null = null) => (): StockInfo => ({ sector, marketCap });

test("freshness is full when posted, half at 45 days, none at 90", () => {
  assert.equal(freshness(0), 1);
  assert.equal(freshness(45), 0.5);
  assert.equal(freshness(90), 0);
  assert.equal(freshness(120), 0);
});

test("one creator, one vote: only the latest stance counts, and hold is no vote", () => {
  const scores = scoreStocks(
    [vote("AAA", "a", "long", 20), vote("AAA", "a", "long", 2), vote("AAA", "b", "long", 30), vote("AAA", "b", "hold", 1)],
    asOf,
  );
  assert.equal(scores.length, 1);
  assert.equal(scores[0]!.creators, 1);
  assert.ok(Math.abs(scores[0]!.net - freshness(2)) < 1e-9);
});

test("votes after the decision date do not count", () => {
  assert.equal(scoreStocks([vote("AAA", "a", "long", -3)], asOf).length, 0);
});

test("a stock needs three creators, a positive score and the size floor", () => {
  const votes = [
    vote("AAA", "a", "long"),
    vote("AAA", "b", "long"),
    vote("BBB", "a", "long"),
    vote("BBB", "b", "long"),
    vote("BBB", "c", "long"),
    vote("CCC", "a", "long"),
    vote("CCC", "b", "short"),
    vote("CCC", "c", "short"),
  ];
  const basket = buildBasket(votes, asOf, info());
  assert.deepEqual(basket.lines.map((l) => l.ticker), ["BBB"]);
  const small = buildBasket(votes, asOf, info("Tech", METHOD.liquidityFloor - 1));
  assert.equal(small.lines.length, 0);
  assert.equal(small.benchmarkWeight, 1);
});

test("no stock above 5%, no sector above 25%, the rest in the benchmark", () => {
  const held = Array.from({ length: 10 }, (_, i) => ({ ticker: `T${i}`, net: 10 - i, creators: 3 }));
  const basket = sizeBasket(held, (t) => ({ sector: Number(t.slice(1)) < 6 ? "Semis" : "Other", marketCap: null }));
  for (const l of basket.lines) assert.ok(l.weight <= METHOD.stockCap + 1e-9);
  const semis = basket.lines.filter((l) => l.sector === "Semis").reduce((a, l) => a + l.weight, 0);
  assert.ok(semis <= METHOD.sectorCap + 1e-9);
  const total = basket.lines.reduce((a, l) => a + l.weight, 0) + basket.benchmarkWeight;
  assert.ok(Math.abs(total - 1) < 1e-9);
  assert.ok(basket.benchmarkWeight > 0.5);
});

test("bigger score, bigger position, under the caps", () => {
  const basket = sizeBasket(
    Array.from({ length: 30 }, (_, i) => ({ ticker: `T${i}`, net: 30 - i, creators: 3 })),
    (t) => ({ sector: `S${Number(t.slice(1)) % 10}`, marketCap: null }),
  );
  const w = new Map(basket.lines.map((l) => [l.ticker, l.weight]));
  assert.ok(w.get("T29")! < w.get("T15")!);
  assert.ok(basket.benchmarkWeight < 1e-6);
});

test("a holding stays while it ranks inside the buffer", () => {
  const ranked = Array.from({ length: 45 }, (_, i) => ({ ticker: `T${i}`, net: 45 - i, creators: 3 }));
  const kept = pickHoldings(ranked, ["T35"]).map((s) => s.ticker);
  assert.ok(kept.includes("T35"));
  assert.equal(kept.length, METHOD.maxHoldings);
  assert.ok(!pickHoldings(ranked, ["T42"]).map((s) => s.ticker).includes("T42"));
});

test("the showcase list alone fills a basket of 20 or more stocks", () => {
  const basket = buildBasket(showcaseVotes(asOf), asOf, info());
  assert.ok(basket.lines.length >= 20);
});

test("one rebalance a month from the start", () => {
  const dates = rebalanceDates(new Date("2026-10-01T00:00:00Z"), new Date("2026-12-16T12:00:00Z"));
  assert.deepEqual(dates.map((d) => d.toISOString().slice(0, 10)), ["2026-10-01", "2026-11-01", "2026-12-01"]);
});

test("a creator's share follows the weight their stances carry", () => {
  const votes = [
    vote("AAA", "a", "long"),
    vote("AAA", "b", "long"),
    vote("AAA", "c", "long"),
    vote("BBB", "a", "long"),
    vote("BBB", "b", "long"),
    vote("BBB", "d", "long"),
    vote("BBB", "e", "short"),
  ];
  const basket = { lines: [{ ticker: "AAA", weight: 0.05, sector: "X" }, { ticker: "BBB", weight: 0.03, sector: "Y" }], benchmarkWeight: 0.92 };
  const shares = creatorShares(votes, asOf, basket);
  assert.ok(shares.get("a")! > shares.get("c")!);
  assert.ok(shares.get("e")! < 0);
  const total = [...shares.values()].reduce((x, y) => x + y, 0);
  assert.ok(Math.abs(total - 0.08) < 1e-9);
});
