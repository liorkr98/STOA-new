import "server-only";

import { clipsToPublications } from "@/lib/feed/build-publications";
import { getClipCardForReport } from "@/lib/db/video-clips";
import { recordRankingImpressions } from "@/lib/db/ranking";
import { emptyViewerContext, loadViewerContext } from "@/lib/ranking/context";
import { pinRequestedReport, rankClips } from "@/lib/ranking/rank";
import { cachedPage } from "@/lib/cache/page";
import { loadClipPublicationPool } from "@/lib/feed/clip-pool";
import { paintSignedInPublications } from "@/lib/feed/build-publications";
import type { ViewerContext } from "@/lib/ranking/types";
import type { FeedPublication } from "@/lib/feed/types";
import type { VideoClipCard } from "@/lib/db/video-clips";

const FEED_PAGE_SIZE = 30;
const FEED_CANDIDATE_POOL = 120;
const VISITOR_FREE_VIDEOS = 3;

export { FEED_PAGE_SIZE, VISITOR_FREE_VIDEOS };

export interface AssembledFeed {
  publications: FeedPublication[];
  impressions: {
    videoId: string;
    reportId: string;
    analystId: string;
    position: number;
    score: number;
    reasons: string[];
  }[];
  missingRequested: boolean;
}

async function assembleFeed(opts: {
  userId: string | null;
  at?: string;
  sessionless: boolean;
  viewer?: ViewerContext;
  pool?: { clips: VideoClipCard[]; publications: FeedPublication[] };
}): Promise<AssembledFeed> {
  const loaded = opts.pool ?? (await loadClipPublicationPool(FEED_CANDIDATE_POOL));
  const pool = loaded.clips;
  const pubsById = new Map(loaded.publications.map((p) => [p.id, p]));
  const viewer = opts.viewer ?? (opts.sessionless ? emptyViewerContext() : await loadViewerContext());
  let clips = pool;
  if (opts.at && /^[0-9a-f-]{36}$/i.test(opts.at) && !pool.some((c) => c.report_id === opts.at)) {
    const requested = await getClipCardForReport(opts.at);
    if (!requested) return { publications: [], impressions: [], missingRequested: true };
    clips = [requested, ...pool];
  }

  const limit = opts.userId ? FEED_PAGE_SIZE : VISITOR_FREE_VIDEOS;
  const { ranked: scored, sectors } = await rankClips(clips, viewer, "feed");
  const pinned = pinRequestedReport(scored, clips, opts.at);
  const atIndex = opts.at ? pinned.findIndex((r) => r.reportId === opts.at) : -1;
  const ranked = (
    atIndex >= limit ? [pinned[atIndex], ...pinned.slice(0, atIndex), ...pinned.slice(atIndex + 1)] : pinned
  ).slice(0, limit);

  let publications: FeedPublication[];
  if (opts.sessionless && ranked.every((r) => pubsById.has(r.reportId))) {
    publications = ranked.map((r) => ({ ...pubsById.get(r.reportId)! }));
  } else {
    publications = ranked.length > 0
      ? await clipsToPublications(ranked.map((r) => r.item), sectors, Date.now(), opts.sessionless)
      : [];
  }
  if (opts.userId) {
    publications = await paintSignedInPublications(
      publications,
      opts.userId,
      [...viewer.followedAnalystIds],
    );
  }

  const reasonsByReport = new Map(ranked.map((r) => [r.reportId, r.reasons]));
  for (const pub of publications) pub.rankReasons = reasonsByReport.get(pub.id);

  return {
    publications,
    impressions: ranked.map((r, i) => ({
      videoId: r.videoId,
      reportId: r.reportId,
      analystId: r.analystId,
      position: i,
      score: r.score,
      reasons: r.reasons,
    })),
    missingRequested: false,
  };
}

export async function loadFeedPage(opts: {
  userId: string | null;
  at?: string;
}): Promise<AssembledFeed> {
  if (!opts.userId && !opts.at) {
    return cachedPage("feed-visitor:v1", 20, () =>
      assembleFeed({ userId: null, sessionless: true }),
    );
  }

  const [pool, viewer] = await Promise.all([
    loadClipPublicationPool(FEED_CANDIDATE_POOL),
    opts.userId ? loadViewerContext() : Promise.resolve(emptyViewerContext()),
  ]);
  return assembleFeed({
    userId: opts.userId,
    at: opts.at,
    sessionless: true,
    viewer,
    pool,
  });
}

export function recordFeedImpressions(
  sessionId: string,
  userId: string | null,
  assembled: AssembledFeed,
): void {
  void recordRankingImpressions({
    sessionId,
    userId,
    surface: "feed",
    rows: assembled.impressions,
  });
}
