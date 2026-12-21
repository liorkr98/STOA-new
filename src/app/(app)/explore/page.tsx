import type { Metadata } from "next";
import { Suspense } from "react";
import { ExploreWall } from "@/components/explore/explore-wall";
import { postFeedComment } from "@/app/actions/feed";
import { getSessionUserId } from "@/lib/db/auth";
import { attachViewerSocial } from "@/lib/feed/build-publications";
import { filterTiles } from "@/lib/explore/wall";
import { formatDispatchDateline, getCycleWindow } from "@/lib/dispatch/cycle";
import { loadViewerContext } from "@/lib/ranking/context";
import { loadExploreWall, recordExploreImpressions } from "@/lib/explore/assemble-explore";

export const metadata: Metadata = {
  title: "Explore",
  description: "A wall of analyst videos to scan and choose from.",
};

/**
 * Explore is on-demand discovery: a wall of faces the reader scans and picks
 * from, handing off to the Feed player. Order comes from the Explore ranker
 * (likes, comments, follow probability, velocity). Tile
 * size follows that order; the wall packs without gaps.
 */
export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ ticker?: string; sector?: string; watch?: string }>;
}) {
  const [{ ticker, sector }, userId] = await Promise.all([searchParams, getSessionUserId()]);
  const sessionId = crypto.randomUUID();
  const [assembled, viewer] = await Promise.all([
    loadExploreWall(userId),
    userId ? loadViewerContext() : Promise.resolve(null),
  ]);
  const pubs = await attachViewerSocial(
    assembled.tiles.map((tile) => tile.pub),
    userId,
    viewer ? [...viewer.followedAnalystIds] : undefined,
  );
  const tiles = assembled.tiles.map((tile, i) => ({ ...tile, pub: pubs[i] ?? tile.pub }));
  const shown = filterTiles(tiles, {
    ticker: ticker ?? null,
    sector: sector ?? null,
  });

  recordExploreImpressions(sessionId, userId, assembled);

  return (
    <Suspense>
      <div className="mx-auto w-full max-w-[var(--w-wide)]">
        <ExploreWall
          tiles={shown}
          tickers={assembled.tickers}
          sectors={assembled.sectors}
          ticker={ticker?.toUpperCase() ?? null}
          sector={sector ?? null}
          dateline={formatDispatchDateline(getCycleWindow().dateIso)}
          canAct={Boolean(userId)}
          canWatch={Boolean(userId)}
          onPost={userId ? postFeedComment : undefined}
        />
      </div>
    </Suspense>
  );
}
