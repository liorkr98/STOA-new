import { test } from "node:test";
import assert from "node:assert/strict";
import { communitiesOpenTo, parseCommunitiesFlag } from "@/lib/flags/communities";

test("unset and anything unrecognised are off", () => {
  for (const raw of [undefined, null, "", "off", "true", "allowlist:"]) {
    assert.deepEqual(parseCommunitiesFlag(raw), { state: "off" }, String(raw));
  }
  assert.equal(communitiesOpenTo("a@x.com", { state: "off" }), false);
});

test("allowlist opens only for listed accounts; on opens for all", () => {
  const flag = parseCommunitiesFlag("allowlist: A@x.com ,b@y.com");
  assert.equal(communitiesOpenTo("a@x.com", flag), true);
  assert.equal(communitiesOpenTo("c@z.com", flag), false);
  assert.equal(communitiesOpenTo(null, flag), false);
  assert.equal(communitiesOpenTo(null, parseCommunitiesFlag("on")), true);
});
