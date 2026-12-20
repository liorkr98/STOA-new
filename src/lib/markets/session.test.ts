import { test } from "node:test";
import assert from "node:assert/strict";
import { marketSession, sessionLabel, untilLabel } from "./session";

const ny = (iso: string) => new Date(iso);

test("open mid-session on a normal weekday", () => {
  // Wed 16 Dec 2026, 13:46 New York (EST, UTC-5).
  const s = marketSession(ny("2026-12-16T18:46:00Z"));
  assert.equal(s.open, true);
  assert.equal(s.minutesUntil, 134);
});

test("closed before the open counts down to 9:30", () => {
  const s = marketSession(ny("2026-12-16T14:00:00Z")); // 9:00 New York
  assert.deepEqual(s, { open: false, minutesUntil: 30 });
});

test("closed after the bell counts to the next morning", () => {
  const s = marketSession(ny("2026-12-16T21:30:00Z")); // 16:30 Wed
  assert.equal(s.open, false);
  assert.equal(s.minutesUntil, 7 * 60 + 30 + 9 * 60 + 30);
});

test("weekend skips to Monday", () => {
  const s = marketSession(ny("2026-12-19T17:00:00Z")); // Sat 12:00
  assert.equal(s.open, false);
  assert.equal(s.minutesUntil, 12 * 60 + 24 * 60 + 9 * 60 + 30);
});

test("Christmas is a holiday and Christmas Eve closes at 13:00", () => {
  assert.equal(marketSession(ny("2026-12-25T16:00:00Z")).open, false);
  const eve = marketSession(ny("2026-12-24T17:00:00Z")); // 12:00 Thu
  assert.deepEqual(eve, { open: true, minutesUntil: 60 });
  assert.equal(marketSession(ny("2026-12-24T18:30:00Z")).open, false); // 13:30
});

test("summer time is handled (EDT, UTC-4)", () => {
  assert.equal(marketSession(ny("2026-07-15T13:35:00Z")).open, true); // 9:35
  assert.equal(marketSession(ny("2026-07-15T13:25:00Z")).open, false); // 9:25
});

test("labels", () => {
  assert.equal(untilLabel(134), "2h 14m");
  assert.equal(untilLabel(45), "45m");
  assert.equal(untilLabel(120), "2h");
  assert.equal(untilLabel(4000), "3 days");
});

test("the status line", () => {
  const open = ny("2026-12-16T18:46:00Z");
  assert.equal(sessionLabel(marketSession(open), open), "US market open · closes in 2h 14m");
  const early = ny("2026-12-16T13:00:00Z"); // 8:00 Wed
  assert.equal(sessionLabel(marketSession(early), early), "US market closed · opens in 1h 30m");
  const sat = ny("2026-12-19T17:00:00Z");
  assert.equal(sessionLabel(marketSession(sat), sat), "US market closed · opens Monday, 9:30 New York time");
});
