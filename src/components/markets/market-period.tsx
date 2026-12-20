"use client";

import { DayChange } from "@/components/markets/day-change";
import { createContext, useCallback, useContext, useEffect, useState, useTransition } from "react";
import { loadMarketMoves } from "@/app/actions/markets";
import { MARKET_PERIODS, sparkPoints, type MarketPeriod, type PeriodMove } from "@/lib/markets/period";

interface PeriodState {
  period: MarketPeriod;
  setPeriod: (period: MarketPeriod) => void;
  moves: Record<string, PeriodMove> | null;
  pending: boolean;
}

const PeriodContext = createContext<PeriodState | null>(null);

/**
 * Holds the Markets time switch. Today's line for each name loads once the
 * page is up; another period loads the first time it is picked and is kept.
 */
export function MarketPeriodProvider({ children }: { children: React.ReactNode }) {
  const [period, setPeriodState] = useState<MarketPeriod>("1D");
  const [loaded, setLoaded] = useState<Partial<Record<MarketPeriod, Record<string, PeriodMove>>>>({});
  const [pending, startTransition] = useTransition();

  const load = useCallback((p: MarketPeriod) => {
    startTransition(async () => {
      const moves = await loadMarketMoves(p);
      setLoaded((prev) => ({ ...prev, [p]: moves }));
    });
  }, []);

  useEffect(() => {
    load("1D");
  }, [load]);

  const setPeriod = useCallback(
    (p: MarketPeriod) => {
      setPeriodState(p);
      if (!loaded[p]) load(p);
    },
    [loaded, load],
  );

  return (
    <PeriodContext.Provider value={{ period, setPeriod, moves: loaded[period] ?? null, pending }}>
      {children}
    </PeriodContext.Provider>
  );
}

/** The switch's state, or null outside Markets (the landing page tape). */
export function useMarketPeriod(): PeriodState | null {
  return useContext(PeriodContext);
}

/**
 * A row's move under the switch, for the server-drawn bands: Today keeps the
 * live day change; another period shows the pending dash until it loads.
 */
export function PeriodChange({ symbol, today }: { symbol: string; today: number | null }) {
  const state = useContext(PeriodContext);
  const change = !state || state.period === "1D" ? today : (state.moves?.[symbol]?.changePercent ?? null);
  return <DayChange percent={change} />;
}

export function MarketPeriodSwitch() {
  const state = useMarketPeriod();
  if (!state) return null;
  return (
    <div className="calls-tf markets-period" role="group" aria-label="Time period for every move on this page">
      {MARKET_PERIODS.map((p) => (
        <button
          key={p.key}
          type="button"
          aria-pressed={state.period === p.key}
          aria-busy={state.pending && state.period === p.key ? true : undefined}
          onClick={() => state.setPeriod(p.key)}
          className="focus-ring"
        >
          {p.label}
        </button>
      ))}
    </div>
  );
}

/** A small line of closes, green when the period ended up, red when down. */
export function Spark({
  values,
  change,
  width,
  height,
  className,
}: {
  values: number[];
  change: number | null;
  width: number;
  height: number;
  className?: string;
}) {
  const points = sparkPoints(values, width, height);
  if (!points) return null;
  const up = change != null ? change >= 0 : values[values.length - 1] >= values[0];
  return (
    <svg
      className={className}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polyline
        points={points}
        fill="none"
        stroke={up ? "var(--up)" : "var(--down)"}
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
