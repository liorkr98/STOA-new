import "server-only";

import { getCandles } from "@/lib/engine/market/candles";
import { cachedPage } from "@/lib/cache/page";
import { buildExplore } from "@/lib/markets/build-explore";
import { periodChangePct } from "@/lib/markets/chart-change";
import { lastSession, thin, type MarketPeriod, type PeriodMove } from "@/lib/markets/period";

/**
 * Every move the Markets page shows, over one period: the tape, the biggest
 * companies of each sector, and every listed row in the bands below. The symbol list comes from the page
 * itself, so a caller can only ask for a period, never for arbitrary names.
 */
export function buildMoves(period: MarketPeriod): Promise<Record<string, PeriodMove>> {
  return cachedPage(`markets-moves-${period}`, period === "1D" ? 120 : 900, () => buildMovesUncached(period));
}

async function buildMovesUncached(period: MarketPeriod): Promise<Record<string, PeriodMove>> {
  const explore = await buildExplore();
  const symbols = [
    ...new Set([
      ...explore.tape.map((t) => t.symbol),
      ...explore.sectors.flatMap((s) => s.leaders.map((l) => l.symbol)),
      ...explore.themes.flatMap((t) => t.constituents.map((c) => c.symbol)),
      ...explore.covered.map((r) => r.symbol),
      ...explore.newlyCovered.map((r) => r.symbol),
      ...explore.uncovered.map((r) => r.symbol),
      ...explore.etfs.map((r) => r.symbol),
    ]),
  ];
  const rows = await Promise.all(
    symbols.map(async (symbol): Promise<[string, PeriodMove]> => {
      const candles = await getCandles(symbol, period);
      const bars = period === "1D" ? lastSession(candles) : candles;
      return [
        symbol,
        {
          changePercent: period === "1D" ? null : periodChangePct(bars),
          spark: thin(bars.map((b) => b.close)),
        },
      ];
    }),
  );
  return Object.fromEntries(rows);
}
