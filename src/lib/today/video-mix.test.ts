import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { mixVideoFirst } from "./video-mix";

const mix = (ids: string[]) => mixVideoFirst(ids, (id) => id.startsWith("v"));

describe("mixVideoFirst", () => {
  it("gives videos two places for every written post, and the first place", () => {
    assert.deepEqual(mix(["w1", "w2", "w3", "v1", "v2", "v3", "v4"]), ["v1", "v2", "w1", "v3", "v4", "w2", "w3"]);
  });

  it("keeps each kind in its own ranked order", () => {
    const out = mix(["w2", "v3", "w1", "v1", "v2"]);
    assert.deepEqual(out.filter((id) => id.startsWith("v")), ["v3", "v1", "v2"]);
    assert.deepEqual(out.filter((id) => id.startsWith("w")), ["w2", "w1"]);
  });

  it("drops nothing when one kind runs out or is missing", () => {
    assert.deepEqual(mix(["w1", "v1", "w2", "w3"]), ["v1", "w1", "w2", "w3"]);
    assert.deepEqual(mix(["w1", "w2"]), ["w1", "w2"]);
    assert.deepEqual(mix(["v1", "v2", "v3"]), ["v1", "v2", "v3"]);
    assert.deepEqual(mix([]), []);
  });
});
