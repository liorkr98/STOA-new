"use server";

import { buildMoves } from "@/lib/markets/build-moves";
import { isMarketPeriod, type PeriodMove } from "@/lib/markets/period";

/** The Markets page's moves over the period its time switch is set to. */
export async function loadMarketMoves(period: string): Promise<Record<string, PeriodMove>> {
  if (!isMarketPeriod(period)) return {};
  return buildMoves(period);
}
