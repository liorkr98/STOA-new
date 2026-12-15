import { test } from "node:test";
import assert from "node:assert/strict";
import { composerState, mergeMessages, publicationIdFrom } from "./chat";
import type { CommunityMessage } from "@/lib/db/communities";

test("composer follows the database's posting rules", () => {
  assert.equal(composerState({ kind: "general" }, "member", null).canPost, true);
  assert.equal(composerState({ kind: "announcements" }, "mod", null).canPost, false);
  assert.equal(composerState({ kind: "announcements" }, "owner", null).canPost, true);
  assert.equal(composerState({ kind: "best_of" }, "owner", null).canPost, false);
  const later = new Date(Date.now() + 3600_000).toISOString();
  assert.equal(composerState({ kind: "general" }, "member", later).canPost, false);
});

test("messages merge oldest first without duplicates", () => {
  const m = (id: string, at: string) => ({ id, created_at: at, body: id }) as CommunityMessage;
  const out = mergeMessages([m("b", "2026-12-15T10:01:00Z"), m("a", "2026-12-15T10:00:00Z")], [m("b", "2026-12-15T10:01:00Z"), m("c", "2026-12-15T10:02:00Z")]);
  assert.deepEqual(out.map((x) => x.id), ["a", "b", "c"]);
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
