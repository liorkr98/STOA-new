import { test } from "node:test";
import assert from "node:assert/strict";
import { isMuted, publicationIdFrom } from "./chat";

test("a mute runs until its end time", () => {
  assert.equal(isMuted(null), false);
  assert.equal(isMuted(new Date(Date.now() + 3600_000).toISOString()), true);
  assert.equal(isMuted(new Date(Date.now() - 1000).toISOString()), false);
});

test("a Stoa post link gives its id", () => {
  assert.equal(publicationIdFrom("https://stoamarket.ai/report/3F2504E0-4F89-11D3-9A0C-0305E82C3301"), "3f2504e0-4f89-11d3-9a0c-0305e82c3301");
  assert.equal(publicationIdFrom("not a link"), null);
});

import { cleanTags, SLUG_PATTERN, slugFromName } from "./slug";

test("community addresses and tags", () => {
  assert.equal(slugFromName("Avi's Notes"), "avis-notes");
  assert.equal(slugFromName("  Semis & AI!! "), "semis-ai");
  assert.ok(SLUG_PATTERN.test(slugFromName("A very long community name that keeps going and going")));
  assert.deepEqual(cleanTags(["AI", "ai", " Semis ", "", "a", "b", "c", "d"]), ["AI", "Semis", "a", "b", "c"]);
});
