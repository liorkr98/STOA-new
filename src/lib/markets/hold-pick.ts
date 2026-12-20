/** How long a press on a sector card must last before its companies pop up. */
export const HOLD_MS = 380;
/** A finger that moves further than this before the hold is scrolling, not holding. */
export const HOLD_SLOP_PX = 10;
/** Distance between bubble centres. */
export const BUBBLE_GAP_PX = 64;

/** Bubble centres, laid out evenly around where the finger came down, kept inside the screen. */
export function bubbleCenters(anchorX: number, count: number, viewportWidth: number, gap = BUBBLE_GAP_PX): number[] {
  if (count <= 0) return [];
  const span = (count - 1) * gap;
  const margin = gap / 2;
  const first = Math.min(Math.max(anchorX - span / 2, margin), Math.max(margin, viewportWidth - margin - span));
  return Array.from({ length: count }, (_, i) => first + i * gap);
}

/** The bubble nearest the finger. */
export function nearestBubble(x: number, centers: number[]): number {
  let best = 0;
  for (let i = 1; i < centers.length; i++) {
    if (Math.abs(centers[i] - x) < Math.abs(centers[best] - x)) best = i;
  }
  return best;
}
