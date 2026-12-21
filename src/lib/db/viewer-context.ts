import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { FollowKind } from "@/lib/db/follows-instruments";
import type { ProfileConfig } from "@/lib/editor/types";

export interface ViewerContextRows {
  followedAnalystIds: string[];
  watchlistTickers: string[];
  sectorInterests: string[];
  dismissedReportIds: string[];
}

/**
 * Viewer ranking inputs for one reader. Read with the service key so this can
 * sit inside the cross-request cache, which cannot use the session cookie.
 * Every query is filtered to that reader.
 */
export async function loadViewerContextRows(userId: string): Promise<ViewerContextRows> {
  const admin = createAdminClient();
  const [profile, follows, instruments, dismissed] = await Promise.all([
    admin.from("profiles").select("profile_config").eq("id", userId).maybeSingle(),
    admin.from("follows").select("analyst_id").eq("follower_id", userId),
    admin.from("follows_instruments").select("kind, symbol").eq("owner_id", userId),
    admin.from("feed_dismissals").select("report_id").eq("user_id", userId),
  ]);

  if (profile.error) throw profile.error;
  if (follows.error) throw follows.error;
  if (instruments.error) throw instruments.error;
  if (dismissed.error) throw dismissed.error;

  const config = (profile.data as { profile_config?: ProfileConfig | null } | null)?.profile_config;
  const sectorInterests = new Set<string>();
  for (const s of config?.interests ?? []) sectorInterests.add(s.toLowerCase());

  const watchlistTickers = new Set<string>();
  for (const row of (instruments.data as { kind: FollowKind; symbol: string }[] | null) ?? []) {
    if (row.kind === "ticker" || row.kind === "etf") watchlistTickers.add(row.symbol.toUpperCase());
    if (row.kind === "sector" || row.kind === "theme") sectorInterests.add(row.symbol.toLowerCase());
  }

  return {
    followedAnalystIds: ((follows.data as { analyst_id: string }[] | null) ?? []).map((r) => r.analyst_id),
    watchlistTickers: [...watchlistTickers],
    sectorInterests: [...sectorInterests],
    dismissedReportIds: ((dismissed.data as { report_id: string }[] | null) ?? []).map((r) => r.report_id),
  };
}
