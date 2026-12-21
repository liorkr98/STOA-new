import { test } from "node:test";
import assert from "node:assert/strict";
import { bubbleCenters, bubbleTop, nearestBubble, pickAt } from "./hold-pick";

test("bubbles centre on the finger", () => {
  assert.deepEqual(bubbleCenters(200, 3, 400, 64), [136, 200, 264]);
});

test("bubbles stay on screen near an edge", () => {
  const c = bubbleCenters(10, 5, 390, 64);
  assert.equal(c[0], 32);
  const r = bubbleCenters(385, 5, 390, 64);
  assert.equal(r[4], 358);
  assert.deepEqual(bubbleCenters(100, 0, 390), []);
});

test("nearestBubble picks by the finger's x", () => {
  const c = [100, 164, 228];
  assert.equal(nearestBubble(0, c), 0);
  assert.equal(nearestBubble(170, c), 1);
  assert.equal(nearestBubble(999, c), 2);
});

test("sliding up past the bubbles or down past the hold cancels", () => {
  const c = [100, 164, 228];
  const holdY = 500;
  assert.equal(bubbleTop(holdY), 404);
  assert.equal(pickAt(170, 500, holdY, c), 1);
  assert.equal(pickAt(170, 420, holdY, c), 1);
  assert.equal(pickAt(170, 560, holdY, c), -1);
  assert.equal(pickAt(170, 370, holdY, c), -1);
  assert.equal(pickAt(100, 540, holdY, c), 0);
});
