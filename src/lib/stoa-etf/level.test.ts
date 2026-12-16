/**
 * Pricing the Stoa ETF. Run with `npm run test:etf`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { closeOn, dailyLevels, reshare, valueOf } from "@/lib/stoa-etf/level";
import type { Basket } from "@/lib/stoa-etf/method";

const basket = (lines: [string, number][], benchmarkWeight = 0): Basket => ({
  lines: lines.map(([ticker, weight]) => ({ ticker, weight, sector: "X" })),
  benchmarkWeight,
});
const series = (o: Record<string, number>) => new Map(Object.entries(o));

test("starts at 100 on the last close before the first decision and follows prices", () => {
  const days = ["2026-09-30", "2026-10-01", "2026-10-02"];
  const closes = new Map([
    ["AAA", series({ "2026-09-30": 10, "2026-10-01": 11, "2026-10-02": 12 })],
    ["SPY", series({ "2026-09-30": 100, "2026-10-01": 100, "2026-10-02": 90 })],
  ]);
  const { levels } = dailyLevels([{ at: new Date("2026-10-01T00:00:00Z"), basket: basket([["AAA", 0.5]], 0.5) }], closes, days);
  assert.deepEqual(levels.map((l) => l.day), days);
  assert.equal(levels[0]!.value, 100);
  assert.ok(Math.abs(levels[1]!.value - 105) < 1e-9);
  assert.ok(Math.abs(levels[2]!.value - (60 + 45)) < 1e-9);
});

test("a rebalance keeps the level and changes the holdings", () => {
  const days = ["2026-09-30", "2026-10-30", "2026-11-02"];
  const closes = new Map([
    ["AAA", series({ "2026-09-30": 10, "2026-10-30": 20, "2026-11-02": 20 })],
    ["BBB", series({ "2026-09-30": 50, "2026-10-30": 50, "2026-11-02": 100 })],
  ]);
  const { levels, shares } = dailyLevels(
    [
      { at: new Date("2026-10-01T00:00:00Z"), basket: basket([["AAA", 1]]) },
      { at: new Date("2026-11-01T00:00:00Z"), basket: basket([["BBB", 1]]) },
    ],
    closes,
    days,
  );
  assert.equal(levels[1]!.value, 200);
  assert.equal(levels[2]!.value, 400);
  assert.deepEqual([...shares.keys()], ["BBB"]);
});

test("a missing close carries forward and an unpriced line goes to the benchmark", () => {
  const days = ["a", "b", "c"];
  assert.equal(closeOn(series({ a: 5 }), days, 2), 5);
  const sh = reshare(100, new Map([["ZZZ", 0.4], ["SPY", 0.6]]), (t) => (t === "SPY" ? 50 : null));
  assert.equal(sh.get("SPY"), 2);
  assert.equal(valueOf(sh, () => 50), 100);
});
