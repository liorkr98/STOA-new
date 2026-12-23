import { test } from "node:test";
import assert from "node:assert/strict";
import { contextTag, earningsLabel } from "./context-tags";

const NOW = Date.parse("2026-12-23T15:00:00Z");

test("earnings within a week win over everything", () => {
  assert.equal(earningsLabel("2026-12-23T21:00:00Z", NOW), "Earnings today");
  assert.equal(earningsLabel("2026-12-24T13:00:00Z", NOW), "Earnings tomorrow");
  assert.equal(earningsLabel("2026-12-28T13:00:00Z", NOW), "Earnings in 5 days");
  assert.equal(earningsLabel("2027-01-15T13:00:00Z", NOW), null);
  assert.equal(earningsLabel("2026-12-20T13:00:00Z", NOW), null);
  assert.equal(
    contextTag({ price: 100, changePercent: 9, earningsAt: "2026-12-24T13:00:00Z" }, true, NOW),
    "Earnings tomorrow",
  );
});

test("a big move either way, rounded", () => {
  assert.equal(contextTag({ price: 100, changePercent: 6.4 }, false, NOW), "Up 6% today");
  assert.equal(contextTag({ price: 100, changePercent: -4.6 }, false, NOW), "Down 5% today");
  assert.equal(contextTag({ price: 100, changePercent: 3.9 }, false, NOW), null);
});

test("near the one-year high or low", () => {
  assert.equal(contextTag({ price: 99, fiftyTwoWeekHigh: 100, fiftyTwoWeekLow: 50 }, false, NOW), "Near 1-year high");
  assert.equal(contextTag({ price: 51, fiftyTwoWeekHigh: 100, fiftyTwoWeekLow: 50 }, false, NOW), "Near 1-year low");
  assert.equal(contextTag({ price: 75, fiftyTwoWeekHigh: 100, fiftyTwoWeekLow: 50 }, false, NOW), null);
});

test("the Stoa ETF is the fallback, also with no quote", () => {
  assert.equal(contextTag({ price: 75, fiftyTwoWeekHigh: 100, fiftyTwoWeekLow: 50 }, true, NOW), "In the Stoa ETF");
  assert.equal(contextTag(undefined, true, NOW), "In the Stoa ETF");
  assert.equal(contextTag(undefined, false, NOW), null);
});
