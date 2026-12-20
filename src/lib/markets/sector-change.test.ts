import { test } from "node:test";
import assert from "node:assert/strict";
import { sectorChange } from "./sector-change";
import type { SectorLeader } from "./types";

const l = (marketCap: number | null, changePercent: number | null): SectorLeader => ({
  symbol: "X",
  company: "X",
  marketCap,
  changePercent,
  publications: 0,
});

test("weights by market value", () => {
  assert.equal(sectorChange([l(300, 1), l(100, -3)]), 0);
});

test("ignores leaders with no change", () => {
  assert.equal(sectorChange([l(100, 2), l(900, null)]), 2);
});

test("falls back to an equal weight when no value is known", () => {
  assert.equal(sectorChange([l(null, 1), l(null, 3)]), 2);
});

test("null when nothing moved", () => {
  assert.equal(sectorChange([l(100, null)]), null);
  assert.equal(sectorChange([]), null);
});
