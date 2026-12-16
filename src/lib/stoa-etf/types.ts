import type { Direction } from "@/lib/types";

/** One point on a chart: UNIX seconds and the index level. */
export type StoaEtfPoint = { time: number; value: number };

export type StoaEtfHolding = {
  ticker: string;
  name: string;
  /** Share of the fund at today's prices, 0 to 1. */
  weight: number;
  dayPct: number | null;
  /** Index points this line added or took away today. */
  points: number;
  /** The S&P 500 fund that holds what the caps leave unfilled. */
  benchmark: boolean;
};

export type StoaEtfMover = { ticker: string; name: string; dayPct: number; points: number };

export type StoaEtfPerson = { handle: string; name: string; avatarUrl: string | null };

type LiveDirection = Exclude<Direction, "hold">;

export type StoaEtfCreator = StoaEtfPerson & { stances: { ticker: string; direction: LiveDirection }[] };

export type StoaEtfMoverStance = {
  ticker: string;
  direction: LiveDirection;
  reportId: string;
  title: string | null;
  creator: StoaEtfPerson;
};

export type StoaEtf = {
  asOf: string;
  startDate: string;
  level: number;
  previousClose: number;
  change: number;
  changePct: number;
  sinceStartPct: number;
  /** True while the fixed showcase list tops the basket up. */
  showcase: boolean;
  lastRebalance: string;
  nextRebalance: string;
  holdings: StoaEtfHolding[];
  stockCount: number;
  movers: StoaEtfMover[];
  moverStances: StoaEtfMoverStance[];
  creators: StoaEtfCreator[];
  creatorsCounted: number;
  intraday: StoaEtfPoint[];
  history: StoaEtfPoint[];
};

export type StoaEtfSummary = { level: number; change: number; changePct: number };
