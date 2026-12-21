"use client";

import { useId, useState, type PointerEvent } from "react";
import { cn } from "@/lib/design/cn";
import { price as fmtPrice } from "@/lib/format";
import type { StoaEtfPoint } from "@/lib/stoa-etf/types";
import { movePct } from "@/components/stoa-etf/format";

const TZ = "Asia/Jerusalem";

function when(unix: number, intraday: boolean): string {
  return new Intl.DateTimeFormat("en-GB", {
    ...(intraday ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short", year: "numeric" }),
    timeZone: TZ,
  }).format(new Date(unix * 1000));
}

function tickLabel(unix: number, intraday: boolean): string {
  return new Intl.DateTimeFormat("en-GB", {
    ...(intraday ? { hour: "2-digit", minute: "2-digit" } : { day: "numeric", month: "short" }),
    timeZone: TZ,
  }).format(new Date(unix * 1000));
}

function monthKey(unix: number): string {
  return new Intl.DateTimeFormat("en-GB", { year: "numeric", month: "2-digit", timeZone: TZ }).format(
    new Date(unix * 1000),
  );
}

/** Round level steps for the side scale: 1, 2 or 5 times a power of ten. */
function niceTicks(min: number, max: number, count = 4): number[] {
  const raw = (max - min) / count || 1;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Number(v.toFixed(6)));
  return out;
}

/**
 * The index's path with what a reader needs to place it: a level scale, dates
 * along the bottom, the high and low of the range, the reference level as a
 * dashed rule, rebalance days, and a crosshair that reads out any point. Green
 * when it ends above the reference, red when below: colour is the price move
 * and nothing else.
 */
export function EtfLine({
  points,
  label,
  base,
  baseLabel,
  intraday,
  height = 260,
  className,
}: {
  points: StoaEtfPoint[];
  /** What the line shows, for screen readers. */
  label: string;
  /** The level the range is measured from (yesterday's close, or the first point). */
  base: number;
  baseLabel: string;
  intraday: boolean;
  height?: number;
  className?: string;
}) {
  const gradientId = useId();
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return null;

  const W = 1000;
  const H = height;
  const pad = 14;
  const values = points.map((p) => p.value);
  const last = values[values.length - 1]!;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const loIdx = values.indexOf(lo);
  const hiIdx = values.indexOf(hi);
  const rawMin = Math.min(lo, base);
  const rawMax = Math.max(hi, base);
  const margin = (rawMax - rawMin) * 0.08 || 1;
  const min = rawMin - margin;
  const max = rawMax + margin;
  const span = max - min;
  const t0 = points[0]!.time;
  const t1 = points[points.length - 1]!.time;
  const xPct = (t: number) => ((t - t0) / (t1 - t0 || 1)) * 100;
  const yPct = (v: number) => ((pad + (1 - (v - min) / span) * (H - pad * 2)) / H) * 100;
  const x = (t: number) => (xPct(t) / 100) * W;
  const y = (v: number) => (yPct(v) / 100) * H;
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(p.time).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const area = `${d} L${W},${H} L0,${H} Z`;
  const up = last >= base;
  const stroke = up ? "var(--up)" : "var(--down)";
  const ticks = niceTicks(min, max);

  const xTickCount = 4;
  const xTicks = Array.from({ length: xTickCount + 1 }, (_, i) => t0 + ((t1 - t0) * i) / xTickCount);

  const rebalances = intraday
    ? []
    : points.filter((p, i) => i > 0 && monthKey(p.time) !== monthKey(points[i - 1]!.time)).map((p) => p.time);

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const t = t0 + ((e.clientX - box.left) / box.width) * (t1 - t0);
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(points[i]!.time - t) < Math.abs(points[best]!.time - t)) best = i;
    }
    setHover(best);
  };

  const hp = hover == null ? null : points[hover]!;
  const hpChange = hp ? ((hp.value - base) / base) * 100 : 0;
  const tipLeft = hp ? xPct(hp.time) : 0;

  return (
    <figure className={cn("m-0", className)}>
      <div className="flex gap-3">
        <div
          className="etf-chart relative min-w-0 flex-1 select-none"
          style={{ height }}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
        >
          <svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            role="img"
            aria-label={`${label}, from ${fmtPrice(values[0]!)} to ${fmtPrice(last)}. High ${fmtPrice(hi)}, low ${fmtPrice(lo)}.`}
            className="absolute inset-0 block h-full w-full overflow-visible"
          >
            <defs>
              <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={stroke} stopOpacity={0.16} />
                <stop offset="100%" stopColor={stroke} stopOpacity={0} />
              </linearGradient>
            </defs>
            {ticks.map((v) => (
              <line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} stroke="var(--border)" vectorEffect="non-scaling-stroke" />
            ))}
            {rebalances.map((t) => (
              <line
                key={t}
                x1={x(t)}
                x2={x(t)}
                y1={0}
                y2={H}
                stroke="var(--border-strong)"
                strokeDasharray="2 4"
                vectorEffect="non-scaling-stroke"
              />
            ))}
            <line
              x1={0}
              x2={W}
              y1={y(base)}
              y2={y(base)}
              stroke="var(--text-mute)"
              strokeDasharray="4 5"
              vectorEffect="non-scaling-stroke"
            />
            <path d={area} fill={`url(#${gradientId})`} />
            <path
              d={d}
              fill="none"
              stroke={stroke}
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {hp ? (
              <line
                x1={x(hp.time)}
                x2={x(hp.time)}
                y1={0}
                y2={H}
                stroke="var(--text)"
                strokeOpacity={0.4}
                vectorEffect="non-scaling-stroke"
              />
            ) : null}
          </svg>

          <span className="etf-chart-base t-meta" style={{ top: `${yPct(base)}%` }}>
            {baseLabel} {fmtPrice(base)}
          </span>

          <Marker
            left={xPct(points[hiIdx]!.time)}
            top={yPct(hi)}
            text={`High ${fmtPrice(hi)}`}
            above
            dot={hiIdx !== points.length - 1}
          />
          {loIdx !== hiIdx ? (
            <Marker
              left={xPct(points[loIdx]!.time)}
              top={yPct(lo)}
              text={`Low ${fmtPrice(lo)}`}
              dot={loIdx !== points.length - 1}
            />
          ) : null}
          <span
            className="etf-chart-dot"
            style={{ left: `${xPct(t1)}%`, top: `${yPct(last)}%`, background: stroke }}
            aria-hidden
          />

          {hp ? (
            <>
              <span
                className="etf-chart-dot"
                style={{ left: `${tipLeft}%`, top: `${yPct(hp.value)}%`, background: stroke }}
                aria-hidden
              />
              <div
                className="etf-chart-tip"
                style={{
                  left: `${tipLeft}%`,
                  transform: `translateX(${tipLeft > 70 ? "-100%" : tipLeft < 30 ? "0" : "-50%"})`,
                }}
                aria-live="polite"
              >
                <span className="t-meta block">{when(hp.time, intraday)}</span>
                <span className="num block text-body font-semibold tabular-nums text-text">{fmtPrice(hp.value)}</span>
                <span className={cn("num block text-ticker tabular-nums", hpChange >= 0 ? "text-gain" : "text-loss")}>
                  {movePct(hpChange)} vs {baseLabel.toLowerCase()}
                </span>
              </div>
            </>
          ) : null}
        </div>

        <div className="relative w-12 shrink-0" style={{ height }} aria-hidden>
          {ticks.map((v) => (
            <span key={v} className="etf-chart-y t-meta num tabular-nums" style={{ top: `${yPct(v)}%` }}>
              {v.toFixed(v >= 1000 ? 0 : 1)}
            </span>
          ))}
        </div>
      </div>

      <div className="t-meta mt-2 flex justify-between pr-[3.75rem]" aria-hidden>
        {xTicks.map((t, i) => (
          <span key={i} className={cn(i > 0 && i < xTickCount && "hidden sm:inline")}>
            {tickLabel(t, intraday)}
          </span>
        ))}
      </div>
      {rebalances.length ? (
        <figcaption className="t-meta mt-2">Dotted lines mark the monthly rebalance, when the basket is reset.</figcaption>
      ) : null}
    </figure>
  );
}

function Marker({
  left,
  top,
  text,
  above,
  dot,
}: {
  left: number;
  top: number;
  text: string;
  above?: boolean;
  dot: boolean;
}) {
  const align = left > 80 ? "-100%" : left < 20 ? "0" : "-50%";
  return (
    <>
      {dot ? <span className="etf-chart-mark" style={{ left: `${left}%`, top: `${top}%` }} aria-hidden /> : null}
      <span
        className="etf-chart-mark-label t-meta num tabular-nums"
        style={{
          left: `${left}%`,
          top: `${top}%`,
          transform: `translate(${align}, ${above ? "calc(-100% - 8px)" : "8px"})`,
        }}
        aria-hidden
      >
        {text}
      </span>
    </>
  );
}
