import "server-only";

import { cache } from "react";
import { cachedPage } from "@/lib/cache/page";
import { getSessionProfile, getSessionUserId } from "@/lib/db/auth";
import { listDismissedReportIds } from "@/lib/db/feed-dismissals";
import { listInstrumentFollowsByKind } from "@/lib/db/follows-instruments";
import { followedAnalystIds } from "@/lib/db/social";
import { loadViewerContextRows, type ViewerContextRows } from "@/lib/db/viewer-context";
import type { ViewerContext } from "./types";

export function viewerContextTag(userId: string): string {
  return `viewer:${userId}`;
}

export function emptyViewerContext(now = Date.now()): ViewerContext {
  return {
    followedAnalystIds: new Set(),
    watchlistTickers: new Set(),
    sectorInterests: new Set(),
    dismissedReportIds: new Set(),
    now,
  };
}

async function loadViewerContextSession(userId: string): Promise<ViewerContextRows> {
  const [profile, followed, instruments, dismissed] = await Promise.all([
    getSessionProfile(),
    followedAnalystIds(userId),
    listInstrumentFollowsByKind(),
    listDismissedReportIds(userId),
  ]);

  const sectorInterests = new Set<string>();
  for (const s of profile?.profile_config?.interests ?? []) sectorInterests.add(s.toLowerCase());
  for (const s of instruments.sector) sectorInterests.add(s.toLowerCase());
  for (const s of instruments.theme) sectorInterests.add(s.toLowerCase());

  const watchlistTickers = new Set<string>();
  for (const t of instruments.ticker) watchlistTickers.add(t.toUpperCase());
  for (const t of instruments.etf) watchlistTickers.add(t.toUpperCase());

  return {
    followedAnalystIds: followed,
    watchlistTickers: [...watchlistTickers],
    sectorInterests: [...sectorInterests],
    dismissedReportIds: dismissed,
  };
}

function rehydrate(rows: ViewerContextRows): ViewerContext {
  return {
    followedAnalystIds: new Set(rows.followedAnalystIds),
    watchlistTickers: new Set(rows.watchlistTickers),
    sectorInterests: new Set(rows.sectorInterests),
    dismissedReportIds: new Set(rows.dismissedReportIds),
    now: Date.now(),
  };
}

export const loadViewerContext = cache(async (): Promise<ViewerContext> => {
  const userId = await getSessionUserId();
  if (!userId) return emptyViewerContext();

  let rows: ViewerContextRows;
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      rows = await cachedPage(
        `viewer:${userId}`,
        20,
        () => loadViewerContextRows(userId),
        [viewerContextTag(userId), `today-user:${userId}`],
      );
    } catch {
      rows = await loadViewerContextSession(userId);
    }
  } else {
    rows = await loadViewerContextSession(userId);
  }

  return rehydrate(rows);
});
