import { cn } from "@/lib/design/cn";
import { price as fmtPrice } from "@/lib/format";
import type { StoaEtfPoint } from "@/lib/stoa-etf/types";

/**
 * The index's path as one line. Green when it ends above where it started,
 * red when below: the colour is the price move and nothing else. A dashed
 * rule marks the starting level.
 */
export function EtfLine({
  points,
  label,
  height = 220,
  className,
}: {
  points: StoaEtfPoint[];
  /** What the line shows, for screen readers. */
  label: string;
  height?: number;
  className?: string;
}) {
  if (points.length < 2) return null;
  const W = 1000;
  const H = height;
  const pad = 6;
  const values = points.map((p) => p.value);
  const first = values[0]!;
  const last = values[values.length - 1]!;
  const min = Math.min(...values, first);
  const max = Math.max(...values, first);
  const span = max - min || 1;
  const t0 = points[0]!.time;
  const t1 = points[points.length - 1]!.time;
  const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * W;
  const y = (v: number) => pad + (1 - (v - min) / span) * (H - pad * 2);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(p.time).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const stroke = last >= first ? "var(--up)" : "var(--down)";

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={`${label}, from ${fmtPrice(first)} to ${fmtPrice(last)}`}
      className={cn("block w-full", className)}
      style={{ height }}
    >
      <line x1={0} x2={W} y1={y(first)} y2={y(first)} stroke="var(--border-strong)" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />
      <path d={d} fill="none" stroke={stroke} strokeWidth={2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
