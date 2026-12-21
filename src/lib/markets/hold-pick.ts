/** How long a press on a sector card must last before its companies pop up. */
export const HOLD_MS = 380;
/** A finger that moves further than this before the hold is scrolling, not holding. */
export const HOLD_SLOP_PX = 10;
/** Distance between bubble centres. */
export const BUBBLE_GAP_PX = 64;
/** Bubble size, and how far above the finger the row sits. */
export const BUBBLE_SIZE_PX = 52;
const BUBBLE_LIFT_PX = 96;
const BUBBLE_MIN_TOP_PX = 72;
/** Sliding this far below where the hold began, or this far above the bubbles, cancels. */
export const CANCEL_DOWN_PX = 56;
export const CANCEL_UP_PX = 28;

/** Top edge of the bubble row for a hold that began at `holdY`. */
export function bubbleTop(holdY: number): number {
  return Math.max(holdY - BUBBLE_LIFT_PX, BUBBLE_MIN_TOP_PX);
}

/**
 * Which bubble the finger points at, or -1 when it has slid away from the row
 * (down past where the hold began, or up past the bubbles): letting go then cancels.
 */
export function pickAt(x: number, y: number, holdY: number, centers: number[]): number {
  const top = bubbleTop(holdY);
  if (y > holdY + CANCEL_DOWN_PX || y < top - CANCEL_UP_PX) return -1;
  return nearestBubble(x, centers);
}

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
