import { buildExplore } from "@/lib/markets/build-explore";
import {
  ExploreCovered,
  ExploreEtfs,
  ExploreNewlyCovered,
  ExploreUncovered,
  MarketTape,
} from "@/components/markets/explore-bands";
import { MarketTapeFallback } from "@/components/markets/market-tape-slot";
import { SectorGlance } from "@/components/markets/sector-glance";
import { ThemeSpotlight } from "@/components/markets/theme-spotlight";
import { MarketMovers } from "@/components/markets/market-movers";

/**
 * Markets bands, streamed so the page shell (title, search) can flush before
 * Yahoo and coverage RPCs finish. Warm visits hit the 20s shared cache.
 */
export async function ExploreSlot() {
  const explore = await buildExplore();
  return (
    <>
      <MarketTape quotes={explore.tape} still explain />
      <SectorGlance sectors={explore.sectors} />
      <MarketMovers rows={explore.movers} videos={explore.videos} />
      <ThemeSpotlight themes={explore.themes} />
      <ExploreCovered rows={explore.covered} />
      <ExploreNewlyCovered rows={explore.newlyCovered} />
      <ExploreEtfs rows={explore.etfs} />
      <ExploreUncovered rows={explore.uncovered} />
    </>
  );
}

export function ExploreFallback() {
  return (
    <>
      <MarketTapeFallback />
      <div className="min-h-[32rem]" aria-hidden />
    </>
  );
}
