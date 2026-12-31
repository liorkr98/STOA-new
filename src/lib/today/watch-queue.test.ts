import { test } from "node:test";
import assert from "node:assert/strict";
import { nextRound, watchQueue } from "./watch-queue";

const items = ["a", "b", "text", "c", "d"].map((reportId) => ({ reportId }));
const watchable = (it: { reportId: string }) => it.reportId !== "text";

test("the clips before the tapped one follow the clips after it", () => {
  assert.deepEqual(watchQueue(items, "c", watchable, 60), ["c", "d", "a", "b"]);
});

test("the last clip in the feed still has every other clip behind it", () => {
  assert.deepEqual(watchQueue(items, "d", watchable, 60), ["d", "a", "b", "c"]);
});

test("a post from outside the feed is followed by the whole feed", () => {
  assert.deepEqual(watchQueue(items, "x", watchable, 60), ["x", "a", "b", "c", "d"]);
});

test("a tapped written piece opens first, and does not come round again", () => {
  assert.deepEqual(watchQueue(items, "text", watchable, 60), ["text", "c", "d", "a", "b"]);
  const written = { clipId: null };
  const clip = { clipId: "1" };
  const gated = { clipId: null, watchGated: true };
  assert.deepEqual(nextRound([written, clip, gated]), [clip, gated]);
  assert.deepEqual(nextRound([written]), [written]);
});
