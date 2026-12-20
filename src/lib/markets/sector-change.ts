import type { SectorLeader } from "@/lib/markets/types";

/** How many of a sector's biggest companies its Markets card carries. */
export const SECTOR_LEADERS = 5;

/** Market-value-weighted day change of a sector's leaders; equal weight when no value is known. */
export function sectorChange(leaders: SectorLeader[]): number | null {
  const known = leaders.filter((l) => l.changePercent != null);
  if (known.length === 0) return null;
  const weighted = known.filter((l) => (l.marketCap ?? 0) > 0);
  if (weighted.length === 0) {
    return known.reduce((a, l) => a + (l.changePercent ?? 0), 0) / known.length;
  }
  const total = weighted.reduce((a, l) => a + (l.marketCap ?? 0), 0);
  return weighted.reduce((a, l) => a + (l.changePercent ?? 0) * (l.marketCap ?? 0), 0) / total;
}
