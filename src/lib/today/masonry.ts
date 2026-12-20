/**
 * Today's feed layout: a masonry of uneven cards where every gap is the same
 * size.
 *
 * Single cards drop into the shortest column. A card or block that spans
 * columns picks the place where it wastes least, and before it is placed the
 * short columns under it are first topped up with single cards pulled from a
 * little further down the list. Whatever height is still missing under a
 * spanning item is handed to the cards above it in that column, so they grow
 * a little (a taller picture, or a little space) instead of leaving a hole.
 *
 * Pure: heights in, positions out. The feed measures the cards and calls this.
 */

export interface MasonryInput {
  key: string;
  /** Columns wanted: 1, 2, or "all". A block may be narrowed to fit (see `flexible`). */
  span: number | "all";
  /** The card's natural height at the width it will be drawn. */
  height: number;
  /** A suggestion block may take 2, its own span, or every column, wherever it fits best. */
  flexible?: boolean;
  /** How much of a column's missing height this card takes: pictures take more than text. */
  stretch?: number;
}

export interface MasonryPlaced {
  key: string;
  column: number;
  span: number;
  x: number;
  y: number;
  width: number;
  /** Height added to the card so the gap under it matches every other gap. */
  extra: number;
}

export interface MasonryLayout {
  items: MasonryPlaced[];
  height: number;
}

export function columnsFor(width: number): number {
  if (width >= 1000) return 4;
  if (width >= 720) return 3;
  if (width >= 520) return 2;
  return 1;
}

const TOLERANCE = 24;
const LOOKAHEAD = 7;
const MAX_PULLS = 3;

/**
 * Lays the items out. `heightAt(key, width)` lets a spanning item report the
 * height it will have at the width it is finally given, since a block that is
 * narrowed from three columns to two grows taller.
 */
export function layoutMasonry(
  input: MasonryInput[],
  width: number,
  gap = 18,
  heightAt?: (key: string, width: number) => number | undefined,
): MasonryLayout {
  const cols = columnsFor(width);
  const colW = (width - gap * (cols - 1)) / cols;
  const H: number[] = Array(cols).fill(0);
  const since: Rec[][] = Array.from({ length: cols }, () => []);
  const out: Rec[] = [];

  const spanOf = (it: MasonryInput) => {
    if (it.span === "all") return cols;
    return Math.max(1, Math.min(cols, it.span));
  };
  const widthOf = (span: number) => span * colW + (span - 1) * gap;
  const heightOf = (it: MasonryInput, span: number) =>
    span === 1 && it.span !== "all" && it.span <= 1 ? it.height : heightAt?.(it.key, widthOf(span)) ?? it.height;

  const put = (it: MasonryInput, column: number, span: number, y: number) => {
    const r: Rec = { it, column, span, y, h: heightOf(it, span), extra: 0 };
    for (let q = column; q < column + span; q++) {
      H[q] = y + r.h + gap;
      since[q] = span === 1 ? [...since[q], r] : [];
    }
    out.push(r);
  };
  const shortest = (from: number, to: number) => {
    let best = from;
    for (let q = from; q < to; q++) if (H[q] < H[best] - 0.5) best = q;
    return best;
  };

  const queue = [...input];
  let pulls = 0;
  let lastStart = -1;
  let lastStart2 = -1;
  let guard = 0;
  while (queue.length && guard++ < input.length * 6 + 50) {
    const it = queue[0];
    let span = spanOf(it);
    if (span === 1) {
      queue.shift();
      const c = shortest(0, cols);
      put(it, c, 1, H[c]);
      continue;
    }

    const options = it.flexible && cols >= 3 ? [...new Set([span, 2, cols])] : [span];
    let start = 0;
    let bestCost = Infinity;
    for (const sp of options) {
      for (let j = 0; j + sp <= cols; j++) {
        const slice = H.slice(j, j + sp);
        const top = Math.max(...slice);
        const cost =
          top * 0.2 +
          slice.reduce((a, h) => a + (top - h), 0) +
          (sp === span ? 0 : 60) +
          (j === lastStart ? 260 : 0) +
          (j === lastStart2 ? 120 : 0);
        if (cost < bestCost) {
          bestCost = cost;
          start = j;
          span = sp;
        }
      }
    }

    const top = Math.max(...H.slice(start, start + span));
    const low = shortest(start, start + span);
    if (top - H[low] > TOLERANCE && pulls < MAX_PULLS) {
      let pick = -1;
      let pickScore = Infinity;
      for (let k = 1; k < Math.min(queue.length, LOOKAHEAD); k++) {
        if (spanOf(queue[k]) !== 1) continue;
        const after = H[low] + queue[k].height + gap;
        const score = after <= top + 8 ? top - after : (after - top) * 1.6 + 40;
        if (score < pickScore) {
          pickScore = score;
          pick = k;
        }
      }
      if (pick > 0) {
        pulls++;
        const [pulled] = queue.splice(pick, 1);
        put(pulled, low, 1, H[low]);
        continue;
      }
    }

    for (let q = start; q < start + span; q++) {
      const missing = top - H[q];
      const above = since[q];
      if (missing > 0.5 && above.length) {
        const total = above.reduce((a, r) => a + (r.it.stretch ?? 1), 0);
        let shift = 0;
        let left = missing;
        above.forEach((r, i) => {
          r.y += shift;
          const share = i === above.length - 1 ? left : Math.round((missing * (r.it.stretch ?? 1)) / total);
          r.extra += share;
          shift += share;
          left -= share;
        });
        H[q] = top;
      }
    }
    queue.shift();
    pulls = 0;
    lastStart2 = lastStart;
    lastStart = start;
    put(it, start, span, Math.max(...H.slice(start, start + span)));
  }

  return {
    items: out.map((r) => ({
      key: r.it.key,
      column: r.column,
      span: r.span,
      x: Math.round(r.column * (colW + gap)),
      y: Math.round(r.y),
      width: Math.round(widthOf(r.span)),
      extra: Math.round(r.extra),
    })),
    height: Math.max(0, Math.round(Math.max(...H) - gap)),
  };
}

interface Rec {
  it: MasonryInput;
  column: number;
  span: number;
  y: number;
  h: number;
  extra: number;
}
