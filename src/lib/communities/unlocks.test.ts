import { test } from "node:test";
import assert from "node:assert/strict";
import { canOpenCommunity, hasUnlocked, nextUnlock, unlockStates, UNLOCKS } from "./unlocks";
import { STOA_RULES } from "./rules";

test("opening needs 100 Stoa followers", () => {
  assert.equal(canOpenCommunity(99), false);
  assert.equal(canOpenCommunity(100), true);
  assert.equal(canOpenCommunity(0, true), true);
  assert.equal(canOpenCommunity(0, false), false);
});

test("the ladder Bar set: 0, 250, 500, 1000 members", () => {
  assert.equal(UNLOCKS.general, 0);
  assert.equal(UNLOCKS.guard_bot, 0);
  for (const f of ["announcements", "lounge", "helper_bots"] as const) assert.equal(UNLOCKS[f], 250);
  for (const f of ["ticker", "best_of", "insights", "polls"] as const) assert.equal(UNLOCKS[f], 500);
  for (const f of ["live_events", "custom"] as const) assert.equal(UNLOCKS[f], 1000);
});

test("unlocks count members, and founding opens everything", () => {
  assert.equal(hasUnlocked("announcements", 249, false), false);
  assert.equal(hasUnlocked("announcements", 250, false), true);
  assert.equal(hasUnlocked("live_events", 3, true), true);
  assert.equal(nextUnlock(260, false), 500);
  assert.equal(nextUnlock(1200, false), null);
  assert.equal(nextUnlock(10, true), null);
  const ticker = unlockStates(340, false).find((s) => s.feature === "ticker");
  assert.deepEqual(ticker, { feature: "ticker", needs: 500, unlocked: false, remaining: 160 });
});

test("Stoa's four rules come first", () => {
  assert.equal(STOA_RULES.length, 4);
});
