import { test } from "node:test";
import assert from "node:assert/strict";
import { basketChange, basketLine, isMarketPeriod, lastSession, periodWords, sparkPoints, thin } from "./period";

test("only the four switch values are periods", () => {
  assert.equal(isMarketPeriod("1W"), true);
  assert.equal(isMarketPeriod("5Y"), false);
  assert.equal(isMarketPeriod(undefined), false);
});

test("period words read as plain English", () => {
  assert.equal(periodWords("1D"), "today");
  assert.equal(periodWords("1Y"), "over the past year");
});

test("thin keeps the first and last values and the requested count", () => {
  const values = Array.from({ length: 100 }, (_, i) => i);
  const out = thin(values, 10);
  assert.equal(out.length, 10);
  assert.equal(out[0], 0);
  assert.equal(out[9], 99);
  assert.deepEqual(thin([1, 2, 3], 10), [1, 2, 3]);
});

test("lastSession keeps only the latest day's bars", () => {
  const bar = (iso: string) => ({
    time: Date.parse(iso) / 1000,
    open: 1,
    high: 1,
    low: 1,
    close: 1,
  });
  const bars = [bar("2026-12-17T20:55:00Z"), bar("2026-12-18T14:30:00Z"), bar("2026-12-18T20:55:00Z")];
  assert.equal(lastSession(bars).length, 2);
  assert.deepEqual(lastSession([]), []);
});

test("sparkPoints spans the box, highest value at the top", () => {
  const pts = sparkPoints([1, 3, 2], 40, 10, 0).split(" ");
  assert.equal(pts.length, 3);
  assert.equal(pts[0], "0.0,10.0");
  assert.equal(pts[1], "20.0,0.0");
  assert.equal(pts[2], "40.0,5.0");
  assert.equal(sparkPoints([1], 40, 10), "");
});

test("basketLine averages each member's move from its own start", () => {
  const line = basketLine([
    [100, 110],
    [50, 45],
  ]);
  assert.equal(line.length, 2);
  assert.equal(line[0], 0);
  assert.ok(Math.abs(line[1] - 0) < 1e-9);
  assert.deepEqual(basketLine([[1]]), []);
});

test("basketLine aligns members of different lengths at the end", () => {
  const line = basketLine([
    [100, 100, 100, 120],
    [10, 11],
  ]);
  assert.equal(line.length, 2);
  assert.ok(Math.abs(line[1] - 15) < 1e-9);
});

test("basketChange ignores unknown moves", () => {
  assert.equal(basketChange([2, null, 4]), 3);
  assert.equal(basketChange([null]), null);
});
