import "server-only";

import { listVideoClipCards } from "@/lib/db/video-clips";
import { recordRankingImpressions } from "@/lib/db/ranking";
import { clipsToPublications } from "@/lib/feed/build-publications";
import {
  EXPLORE,
  filterOptions,
  sizeTilesByRank,
  type ExploreTile,
} from "@/lib/explore/wall";
import { publicationAttention } from "@/lib/lifecycle/stages";
import { emptyViewerContext, loadViewerContext } from "@/lib/ranking/context";
import { rankClips } from "@/lib/ranking/rank";
import { cachedPage } from "@/lib/cache/page";
import type { ViewerContext } from "@/lib/ranking/types";

export interface AssembledExplore {
  tiles: ExploreTile[];
  tickers: string[];
  sectors: string[];
  impressions: {
    videoId: string;
    reportId: string;
    analystId: string;
    position: number;
    score: number;
    reasons: string[];
  }[];
}

async function assembleExplore(sessionless: boolean, viewer?: ViewerContext): Promise<AssembledExplore> {
  const clips = await listVideoClipCards(EXPLORE.CANDIDATE_POOL);
  const ctx = viewer ?? (sessionless ? emptyViewerContext() : await loadViewerContext());
  const { ranked, sectors } = await rankClips(clips, ctx, "explore");
  const pubs = await clipsToPublications(
    ranked.map((r) => r.item),
    sectors,
    Date.now(),
    sessionless,
  );
  const reasonsByReport = new Map(ranked.map((r) => [r.reportId, r.reasons]));
  for (const pub of pubs) pub.rankReasons = reasonsByReport.get(pub.id);

  const attention = new Map(
    ranked
      .filter((r) => r.item.report)
      .map((r) => [
        r.item.report!.id,
        publicationAttention({
          views: r.item.report!.views ?? 0,
          likes: r.item.report!.likes ?? 0,
          comments: r.item.report!.comment_count ?? 0,
        }),
      ]),
  );
  const tiles = sizeTilesByRank(pubs, (p) => ({
    since: p.publishedAt,
    total: attention.get(p.id) ?? 0,
  })).slice(0, EXPLORE.TARGET_TILES);
  const options = filterOptions(tiles);

  return {
    tiles,
    tickers: options.tickers,
    sectors: options.sectors,
    impressions: ranked.slice(0, EXPLORE.TARGET_TILES).map((r, i) => ({
      videoId: r.videoId,
      reportId: r.reportId,
      analystId: r.analystId,
      position: i,
      score: r.score,
      reasons: r.reasons,
    })),
  };
}

export async function loadExploreWall(userId: string | null): Promise<AssembledExplore> {
  if (!userId) {
    return cachedPage("explore-public:v1", 20, () => assembleExplore(true));
  }
  return assembleExplore(false);
}

export function recordExploreImpressions(
  sessionId: string,
  userId: string | null,
  assembled: AssembledExplore,
): void {
  void recordRankingImpressions({
    sessionId,
    userId,
    surface: "explore",
    rows: assembled.impressions,
  });
}
