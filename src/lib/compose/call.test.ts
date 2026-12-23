import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { callHeadline, callTimeframeLabel, isCallTimeframe } from "./call";
import { publicationTypeFrom } from "./modes";

describe("calls", () => {
  it("reads a short post with a timeframe as a Call", () => {
    assert.equal(publicationTypeFrom("short_post", "3m"), "call");
    assert.equal(publicationTypeFrom("short_post", null), "brief");
  });

  it("names itself when the creator writes no headline", () => {
    assert.equal(callHeadline(" nvda", "long", "3m"), "NVDA long, 3 months");
    assert.equal(callTimeframeLabel("1y"), "1 year");
    assert.equal(isCallTimeframe("2w"), false);
  });
});
