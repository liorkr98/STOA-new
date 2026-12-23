/**
 * A Call (Bar, 2026-12-23): a stock, a direction and a timeframe. Stored as a
 * short post with `reports.call_timeframe` set (migration 0075). Nothing
 * grades it: the mechanism behind calls is for later.
 */

export type CallTimeframe = "1w" | "1m" | "3m" | "6m" | "1y";

export const CALL_TIMEFRAMES: { key: CallTimeframe; label: string }[] = [
  { key: "1w", label: "1 week" },
  { key: "1m", label: "1 month" },
  { key: "3m", label: "3 months" },
  { key: "6m", label: "6 months" },
  { key: "1y", label: "1 year" },
];

export function isCallTimeframe(raw: unknown): raw is CallTimeframe {
  return typeof raw === "string" && CALL_TIMEFRAMES.some((t) => t.key === raw);
}

export function callTimeframeLabel(key: CallTimeframe | null | undefined): string | null {
  return CALL_TIMEFRAMES.find((t) => t.key === key)?.label ?? null;
}

/** The headline a call gets when the creator writes none: "NVDA long, 3 months". */
export function callHeadline(
  ticker: string,
  direction: "long" | "short" | "hold" | null,
  timeframe: CallTimeframe | null,
): string {
  const parts = [ticker.trim().toUpperCase(), direction].filter(Boolean).join(" ");
  const tf = callTimeframeLabel(timeframe);
  return tf ? `${parts}, ${tf}` : parts;
}
