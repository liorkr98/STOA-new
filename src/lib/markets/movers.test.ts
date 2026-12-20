import { test } from "node:test";
import assert from "node:assert/strict";
import { coveredBefore, periodStart, rankMovers, videosFor } from "./movers";
import type { CoverNote } from "./types";

test("rankMovers splits risers from fallers, biggest first, and skips unknowns", () => {
  const rows = [
    { s: "A", change: 3 },
    { s: "B", change: -5 },
    { s: "C", change: null },
    { s: "D", change: 9 },
    { s: "E", change: 0 },
    { s: "F", change: -1 },
  ];
  const { winners, losers } = rankMovers(rows, 5);
  assert.deepEqual(winners.map((r) => r.s), ["D", "A"]);
  assert.deepEqual(losers.map((r) => r.s), ["B", "F"]);
  assert.equal(rankMovers(rows, 1).winners.length, 1);
});

const note = (handle: string, iso: string, reportId = handle + iso): CoverNote => ({
  reportId,
  handle,
  name: handle,
  avatarUrl: null,
  stance: "long",
  type: "video",
  publishedAt: iso,
});

test("coveredBefore keeps each creator once, only before the move, newest first", () => {
  const start = Date.parse("2026-12-10T00:00:00Z");
  const out = coveredBefore(
    [
      note("ann", "2026-12-12T00:00:00Z"),
      note("ann", "2026-12-01T00:00:00Z"),
      note("ann", "2026-11-01T00:00:00Z"),
      note("ben", "2026-12-05T00:00:00Z"),
      note("cy", "2026-12-15T00:00:00Z"),
    ],
    start,
  );
  assert.deepEqual(
    out.map((c) => [c.handle, c.publishedAt]),
    [
      ["ben", "2026-12-05T00:00:00Z"],
      ["ann", "2026-12-01T00:00:00Z"],
    ],
  );
});

test("periodStart counts back from now", () => {
  const now = Date.parse("2026-12-20T12:00:00Z");
  assert.equal(new Date(periodStart("1W", now)).toISOString(), "2026-12-13T12:00:00.000Z");
});

test("videosFor follows the names' order and skips names without a video", () => {
  const vids = [{ ticker: "MU" }, { ticker: "nvda" }, { ticker: "KO" }];
  assert.deepEqual(
    videosFor(vids, ["NVDA", "TSLA", "MU"], 4).map((v) => v.ticker),
    ["nvda", "MU"],
  );
  assert.equal(videosFor(vids, ["NVDA", "MU"], 1).length, 1);
});
