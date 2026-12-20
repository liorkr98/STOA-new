import { test } from "node:test";
import assert from "node:assert/strict";
import { columnsFor, layoutMasonry, type MasonryInput } from "./masonry";

const card = (key: string, height: number, span: number | "all" = 1, flexible = false): MasonryInput => ({
  key,
  height,
  span,
  flexible,
  stretch: 1,
});

test("columns follow the width", () => {
  assert.equal(columnsFor(390), 1);
  assert.equal(columnsFor(600), 2);
  assert.equal(columnsFor(800), 3);
  assert.equal(columnsFor(1132), 4);
});

test("single cards fill the shortest column", () => {
  const { items } = layoutMasonry([card("a", 300), card("b", 100), card("c", 100), card("d", 100), card("e", 50)], 1132);
  const e = items.find((i) => i.key === "e")!;
  assert.equal(e.y, 118, "lands under one of the short cards");
});

test("every gap under a spanning block is the same size", () => {
  const input = [
    card("a", 320),
    card("b", 180),
    card("c", 260),
    card("d", 140),
    card("e", 220),
    card("f", 200),
    card("block", 400, 3, true),
    card("g", 240),
    card("h", 160),
  ];
  const gap = 18;
  const { items } = layoutMasonry(input, 1132, gap);
  const block = items.find((i) => i.key === "block")!;
  for (let col = block.column; col < block.column + block.span; col++) {
    const above = items.filter((i) => i.key !== "block" && i.column <= col && col < i.column + i.span && i.y < block.y);
    if (!above.length) continue;
    const bottom = Math.max(...above.map((i) => i.y + input.find((c) => c.key === i.key)!.height + i.extra));
    assert.ok(Math.abs(block.y - (bottom + gap)) <= 1, `column ${col} meets the block with one gap`);
  }
});

test("a phone stacks everything in one column", () => {
  const { items, height } = layoutMasonry([card("a", 100), card("b", 200, 2), card("c", 50, "all")], 390, 18);
  assert.deepEqual(items.map((i) => i.y), [0, 118, 336]);
  assert.equal(height, 386);
});
