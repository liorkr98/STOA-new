import { test } from "node:test";
import assert from "node:assert/strict";
import { companyName } from "./format";

test("legal suffixes go", () => {
  assert.equal(companyName("NVIDIA Corporation"), "NVIDIA");
  assert.equal(companyName("Apple Inc."), "Apple");
  assert.equal(companyName("Alphabet Inc. Class A"), "Alphabet");
  assert.equal(companyName("ASML Holding N.V."), "ASML");
  assert.equal(companyName("Coca-Cola Company (The)"), "Coca-Cola");
  assert.equal(companyName("Goldman Sachs Group, Inc."), "Goldman Sachs Group");
});

test("long names are cut back to their first words", () => {
  assert.equal(companyName("Taiwan Semiconductor Manufacturing Company Limited"), "Taiwan Semiconductor");
  assert.equal(companyName("Advanced Micro Devices, Inc."), "Advanced Micro Devices");
});

test("short names and a trailing dash", () => {
  assert.equal(companyName("Meta Platforms -"), "Meta Platforms");
  assert.equal(companyName("Visa"), "Visa");
  assert.equal(companyName("SE"), "SE");
});
