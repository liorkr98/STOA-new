import { test } from "node:test";
import assert from "node:assert/strict";
import { canOpenCommunity } from "./unlocks";
import { STOA_RULES } from "./rules";

test("opening needs 100 Stoa followers", () => {
  assert.equal(canOpenCommunity(99), false);
  assert.equal(canOpenCommunity(100), true);
  assert.equal(canOpenCommunity(0, true), true);
  assert.equal(canOpenCommunity(0, false), false);
});

test("Stoa's four rules come first", () => {
  assert.equal(STOA_RULES.length, 4);
});
