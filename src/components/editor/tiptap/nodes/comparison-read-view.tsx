"use client";

import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { seriesColor } from "@/lib/design/chart-theme";
import type { Comparison } from "@/lib/market/types";

function isComparison(value: unknown): value is Comparison {
  if (!value || typeof value !== "object") return false;
  const v = value as Comparison;
  return Array.isArray(v.series) && Array.isArray(v.periods);
}

function pathFor(values: Array<number | null>, x: (i: number) => number, y: (v: number) => number): string {
  let d = "";
  let pen = false;
  values.forEach((v, i) => {
    if (v == null) {
      pen = false;
      return;
    }
    d += `${pen ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`;
    pen = true;
  });
  return d;
}

/** The cached comparison, drawn as lines. No chart library. */
export function ComparisonReadView({ node }: NodeViewProps) {
  const comparison = isComparison(node.attrs.comparison) ? node.attrs.comparison : null;
  if (!comparison?.series.length) {
    return (
      <NodeViewWrapper contentEditable={false} className="my-4 rounded-panel border border-dashed border-border bg-surface px-4 py-8 text-center">
        <p className="text-ticker text-text-mute">Comparison unavailable</p>
      </NodeViewWrapper>
    );
  }
  const w = 640;
  const h = 200;
  const pad = { l: 8, r: 8, t: 12, b: 8 };
  const nums = comparison.series.flatMap((s) => s.values.filter((v): v is number => v != null));
  const min = nums.length ? Math.min(...nums) : 0;
  const max = nums.length ? Math.max(...nums) : 1;
  const span = max - min || 1;
  const n = Math.max(2, ...comparison.series.map((s) => s.values.length));
  const x = (i: number) => pad.l + (i / (n - 1)) * (w - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - min) / span) * (h - pad.t - pad.b);
  const label = comparison.series.map((s) => s.symbol).join(", ");

  return (
    <NodeViewWrapper
      contentEditable={false}
      role="figure"
      aria-label={`Comparison of ${label}`}
      className="my-4 overflow-hidden rounded-panel border border-border bg-surface"
    >
      <svg viewBox={`0 0 ${w} ${h}`} className="h-52 w-full" role="img">
        {comparison.series.map((s, i) => (
          <path
            key={s.symbol}
            d={pathFor(s.values, x, y)}
            fill="none"
            stroke={seriesColor(i)}
            strokeWidth={2}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
      </svg>
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-3 pb-3">
        {comparison.series.map((s, i) => (
          <span key={s.symbol} className="num inline-flex items-center gap-1.5 text-ticker text-text">
            <span className="h-2 w-2 rounded-avatar" style={{ background: seriesColor(i) }} />
            {s.symbol}
          </span>
        ))}
      </div>
    </NodeViewWrapper>
  );
}
