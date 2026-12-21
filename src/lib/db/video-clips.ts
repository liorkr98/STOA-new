import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import { cachedPage } from "@/lib/cache/page";
import { createAdminClient } from "@/lib/supabase/admin";
import { signMediaUrls } from "@/lib/media/sign";
import { clipDurationSeconds } from "@/lib/video/clip-duration";
import { CALL_JOIN, publicationRow, reportsHaveStance } from "@/lib/db/publication-row";
import type { Report } from "@/lib/types";

/**
 * video_clips + video_view_events data layer (the video-first Feed). The only
 * place these tables are read/written. RLS: creator manages own rows; published
 * + ready rows are publicly readable (the teaser is public by design). The
 * paywalled depth stays behind the linked report, unchanged.
 *
 * The media columns (the Bunny guid and the playback, poster, preview and
 * caption URLs) are not read through the reader's client: migration 0069 takes
 * them away from anonymous readers. Rows are read without them under the
 * reader's RLS, then `withMedia` adds them with the service key and signs them
 * (src/lib/media/sign.ts), so a link leaves the server only short-lived.
 */

export type VideoClipStatus = "processing" | "ready" | "failed";

export interface VideoClip {
  id: string;
  report_id: string;
  creator_id: string;
  bunny_video_guid: string;
  playback_url: string;
  thumbnail_url: string | null;
  preview_url: string | null;
  caption_vtt_url: string | null;
  transcript: string | null;
  duration_seconds: number;
  status: VideoClipStatus;
  fact_check_results: Record<string, unknown> | null;
  created_at: string;
  published_at: string | null;
  /** Funnel counters maintained by a trigger on video_view_events. */
  play_count?: number;
  completion_count?: number;
  click_through_count?: number;
}

/** A published clip joined to its report (with author and stance) for feed cards. */
export interface VideoClipCard extends VideoClip {
  report: Report | null;
}

/** Every column but the media ones, for reads under the reader's RLS. */
const READ_COLUMNS =
  "id, report_id, creator_id, transcript, duration_seconds, status, fact_check_results, created_at, published_at, play_count, completion_count, click_through_count";

/** Feed/Explore cards skip transcript and fact-check blobs; those stay on the clip row for processing. */
const CARD_COLUMNS =
  "id, report_id, creator_id, duration_seconds, status, created_at, published_at, play_count, completion_count, click_through_count";

const MEDIA_COLUMNS = "id, bunny_video_guid, playback_url, thumbnail_url, preview_url, caption_vtt_url";

type ClipMedia = Pick<VideoClip, "id" | "bunny_video_guid" | "playback_url" | "thumbnail_url" | "preview_url" | "caption_vtt_url">;

/**
 * Adds each row's media, read with the service key and signed. Rows reach
 * here only after the reader's own RLS has let them through, so this never
 * widens which clips a reader gets, only how their links are delivered.
 */
async function withMedia<T extends { id: string }>(rows: T[]): Promise<(T & ClipMedia)[]> {
  if (rows.length === 0) return [];
  const { data } = await createAdminClient().from("video_clips").select(MEDIA_COLUMNS).in("id", rows.map((r) => r.id));
  const media = new Map(((data ?? []) as ClipMedia[]).map((m) => [m.id, m]));
  const sign = await signMediaUrls(
    [...media.values()].flatMap((m) => [m.playback_url, m.thumbnail_url, m.preview_url, m.caption_vtt_url]),
  );
  return rows.map((row) => {
    const m = media.get(row.id);
    return {
      ...row,
      bunny_video_guid: m?.bunny_video_guid ?? "",
      playback_url: sign(m?.playback_url) ?? "",
      thumbnail_url: sign(m?.thumbnail_url),
      preview_url: sign(m?.preview_url),
      caption_vtt_url: sign(m?.caption_vtt_url),
    };
  });
}

const REPORT_CARD_COLUMNS =
  "id, author_id, type, status, title, summary, access, price, ticker, theme_tag, primary_tag, secondary_tags, feed_preview_seconds, video_edit, views, likes, comment_count, published_at, created_at";

/** The card select. `stance` is named only once the column exists (migration 0065). */
async function cardSelect(): Promise<string> {
  const columns = (await reportsHaveStance()) ? `${REPORT_CARD_COLUMNS}, stance` : REPORT_CARD_COLUMNS;
  return `${CARD_COLUMNS}, report:reports!video_clips_report_id_fkey(${columns}, author:profiles!reports_author_id_fkey(id, handle, display_name, avatar_url, followers_count), ${CALL_JOIN})`;
}

function normalizeCard(row: Record<string, unknown>): VideoClipCard {
  const rawReport = row.report as Record<string, unknown> | null;
  const report: Report | null = rawReport ? publicationRow(rawReport) : null;
  return { ...(row as unknown as VideoClip), report };
}

export async function createVideoClip(input: {
  reportId: string;
  bunnyGuid: string;
  playbackUrl: string;
  thumbnailUrl?: string | null;
  previewUrl?: string | null;
}): Promise<VideoClip | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from("video_clips")
    .insert({
      report_id: input.reportId,
      creator_id: user.id,
      bunny_video_guid: input.bunnyGuid,
      playback_url: input.playbackUrl,
      thumbnail_url: input.thumbnailUrl ?? null,
      preview_url: input.previewUrl ?? null,
      status: "processing",
    })
    .select(READ_COLUMNS)
    .maybeSingle();
  if (error || !data) return null;
  const [clip] = await withMedia([data as unknown as VideoClip]);
  return clip;
}

export async function getVideoClip(id: string): Promise<VideoClip | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("video_clips").select(READ_COLUMNS).eq("id", id).maybeSingle();
  if (error || !data) return null;
  const [clip] = await withMedia([data as unknown as VideoClip]);
  return clip;
}

export async function getVideoClipCard(id: string): Promise<VideoClipCard | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("video_clips").select(await cardSelect()).eq("id", id).maybeSingle();
  if (error || !data) return null;
  const [card] = await withMedia([normalizeCard(data as unknown as Record<string, unknown>)]);
  return card;
}

export async function listVideosByReport(reportId: string): Promise<VideoClip[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("video_clips")
    .select(READ_COLUMNS)
    .eq("report_id", reportId)
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return withMedia(data as unknown as VideoClip[]);
}

/** Every clip by one creator in any status, newest first (the owner's Studio list). */
export async function listClipsByCreator(creatorId: string): Promise<VideoClip[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("video_clips")
    .select(READ_COLUMNS)
    .eq("creator_id", creatorId)
    .order("created_at", { ascending: false });
  if (error || !data) return [];
  return withMedia(data as unknown as VideoClip[]);
}

/** Every published, ready clip by one creator, newest first (profile shelves). */
export async function listReadyClipsByCreator(creatorId: string): Promise<VideoClip[]> {
  return cachedPage(`clips-ready:creator:${creatorId}`, 20, async () => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("video_clips")
      .select(READ_COLUMNS)
      .eq("creator_id", creatorId)
      .eq("status", "ready")
      .not("published_at", "is", null)
      .order("published_at", { ascending: false });
    if (error || !data) return [];
    return withMedia(data as unknown as VideoClip[]);
  });
}

/** Which of these reports have a ready, published clip. One query, not one per report. */
export async function listReportIdsWithClips(reportIds: string[]): Promise<Set<string>> {
  if (reportIds.length === 0) return new Set();
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("video_clips")
    .select("report_id")
    .in("report_id", reportIds)
    .eq("status", "ready")
    .not("published_at", "is", null);
  if (error || !data) return new Set();
  return new Set((data as { report_id: string }[]).map((r) => r.report_id));
}

/**
 * The published, ready clip of each of these reports, newest winning, keyed by
 * report. Public client: the teaser is public by design, the depth stays
 * behind the report's own RLS.
 */
export async function listReadyClipsForReports(reportIds: string[]): Promise<Map<string, VideoClip>> {
  if (reportIds.length === 0) return new Map();
  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("video_clips")
    .select(CARD_COLUMNS)
    .in("report_id", reportIds)
    .eq("status", "ready")
    .not("published_at", "is", null)
    .order("published_at", { ascending: false });
  if (error || !data) return new Map();
  const newest = new Map<string, VideoClip>();
  for (const clip of data as unknown as VideoClip[]) {
    if (!newest.has(clip.report_id)) newest.set(clip.report_id, clip);
  }
  const signed = await withMedia([...newest.values()]);
  return new Map(signed.map((clip) => [clip.report_id, clip]));
}

/**
 * The published, ready clip for one publication, for the report page.
 *
 * Public client, so it answers for a signed-out reader: the teaser is public by
 * design and the paywalled depth stays behind the report's own RLS. Newest wins
 * if a publication somehow carries more than one.
 */
export async function getReadyClipForReport(reportId: string): Promise<VideoClip | null> {
  return cachedPage(`clip-ready:${reportId}`, 20, async () => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("video_clips")
      .select(READ_COLUMNS)
      .eq("report_id", reportId)
      .eq("status", "ready")
      .not("published_at", "is", null)
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    const [clip] = await withMedia([data as unknown as VideoClip]);
    return clip;
  });
}

/** Published, ready clips for the Feed and the Explore wall. */
export async function listVideoClipCards(limit = 36): Promise<VideoClipCard[]> {
  // Signed links last four hours. A 20s cache cannot hand out an expired link.
  return cachedPage(`video-cards:signed:${limit}`, 20, async () => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("video_clips")
      .select(await cardSelect())
      .eq("status", "ready")
      .not("published_at", "is", null)
      .order("published_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    const rows = (data as unknown as Record<string, unknown>[])
      .map(normalizeCard)
      .filter((c) => c.report && c.report.status === "published");
    return withMedia(rows);
  });
}

/**
 * One publication's published, ready clip as a Feed card, newest first: for a
 * link to a video older than the Feed's candidate pool (a cart reference).
 * Null when the publication has no clip (a written piece) or is not published.
 */
export async function getClipCardForReport(reportId: string): Promise<VideoClipCard | null> {
  return cachedPage(`clip-card:${reportId}`, 20, async () => {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("video_clips")
      .select(await cardSelect())
      .eq("report_id", reportId)
      .eq("status", "ready")
      .not("published_at", "is", null)
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error || !data) return null;
    const card = normalizeCard(data as unknown as Record<string, unknown>);
    if (card.report?.status !== "published") return null;
    const [signed] = await withMedia([card]);
    return signed;
  });
}

/** Webhook path: mark a clip ready with Bunny CDN URLs + duration. Service-role. */
export async function markVideoClipReadyByGuid(
  guid: string,
  fields: {
    playbackUrl: string;
    thumbnailUrl: string | null;
    previewUrl: string | null;
    captionVttUrl: string | null;
    durationSeconds: number;
    status: VideoClipStatus;
  },
): Promise<void> {
  const admin = createAdminClient();
  await admin
    .from("video_clips")
    .update({
      playback_url: fields.playbackUrl,
      thumbnail_url: fields.thumbnailUrl,
      preview_url: fields.previewUrl,
      caption_vtt_url: fields.captionVttUrl,
      duration_seconds: clipDurationSeconds(fields.durationSeconds),
      status: fields.status,
    })
    .eq("bunny_video_guid", guid);
}

export async function setVideoClipTranscriptByGuid(guid: string, transcript: string): Promise<void> {
  const admin = createAdminClient();
  await admin.from("video_clips").update({ transcript }).eq("bunny_video_guid", guid);
}

/** Creator publish path: attach fact-check + transcript, flip published_at. */
export async function publishVideoClip(
  id: string,
  fields: { transcript: string; factCheck: Record<string, unknown> },
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "sign in required" };

  const { error } = await supabase
    .from("video_clips")
    .update({
      transcript: fields.transcript,
      fact_check_results: fields.factCheck,
      published_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("creator_id", user.id);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function deleteVideoClip(id: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "sign in required" };
  const { error } = await supabase.from("video_clips").delete().eq("id", id).eq("creator_id", user.id);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

/** Metrics (Part 2.7). Anonymous inserts allowed; RLS restricts reads. */
export async function recordVideoViewEvent(input: {
  videoId: string;
  watchedSeconds?: number;
  completed?: boolean;
  clickedThroughToReport?: boolean;
  sessionId?: string | null;
  videoLengthSeconds?: number;
  replayed?: boolean;
  skippedAtSeconds?: number | null;
  surface?: string | null;
  positionInFeed?: number | null;
}): Promise<{ ok: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { error } = await supabase.from("video_view_events").insert({
    video_id: input.videoId,
    viewer_id: user?.id ?? null,
    watched_seconds: input.watchedSeconds ?? null,
    completed: input.completed ?? false,
    clicked_through_to_report: input.clickedThroughToReport ?? false,
    session_id: input.sessionId ?? null,
    video_length_seconds: input.videoLengthSeconds ?? null,
    replayed: input.replayed ?? false,
    skipped_at_seconds: input.skippedAtSeconds ?? null,
    surface: input.surface ?? null,
    position_in_feed: input.positionInFeed ?? null,
  });
  return { ok: !error };
}

/**
 * Promote a clip to live once Bunny reports it finished. Runs without a user
 * session (webhook / cron / on-view reconcile), so it uses the admin client.
 * `published_at` is only stamped when the parent publication is already public:
 * a clip on a draft stays dark until the draft itself publishes.
 */
export async function markClipLiveByGuid(guid: string): Promise<boolean> {
  const admin = createAdminClient();
  const { data: clip } = await admin
    .from("video_clips")
    .select("id, report_id, published_at")
    .eq("bunny_video_guid", guid)
    .maybeSingle();
  if (!clip || clip.published_at) return false;

  const { data: report } = await admin
    .from("reports")
    .select("status")
    .eq("id", clip.report_id)
    .maybeSingle();
  if (report?.status !== "published") return false;

  await admin
    .from("video_clips")
    .update({ published_at: new Date().toISOString() })
    .eq("id", clip.id);
  return true;
}

/** Clips Bunny may have finished while no webhook was delivered. */
export async function listUnsettledClips(limit = 50): Promise<
  Array<{ id: string; bunny_video_guid: string; status: string; published_at: string | null }>
> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("video_clips")
    .select("id, bunny_video_guid, status, published_at")
    .or("status.eq.processing,and(status.eq.ready,published_at.is.null)")
    .order("created_at", { ascending: false })
    .limit(limit);
  return data ?? [];
}

/** An unsettled clip on a report, if one exists. Drives the on-view reconcile. */
export async function getUnsettledClipForReport(
  reportId: string,
): Promise<{ bunny_video_guid: string } | null> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("video_clips")
      .select("bunny_video_guid")
      .eq("report_id", reportId)
      .or("status.eq.processing,and(status.eq.ready,published_at.is.null)")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    return data ?? null;
  } catch {
    // Missing service role must not 441 the publication page.
    return null;
  }
}

/**
 * A clip that exists but is not live yet: still processing, finished but not
 * yet promoted (the on-view reconcile settles that), or failed. Status and
 * age only. Read with the service role because row security hides a clip
 * from everyone but its creator until it is ready and published, and a
 * publication must not look video-less to a stranger while its clip is on
 * the way.
 */
export interface PendingClip {
  id: string;
  reportId: string;
  status: VideoClipStatus;
  createdAt: string;
}

function pendingRows(
  rows: { id: string; report_id: string; status: string; created_at: string }[] | null,
): PendingClip[] {
  return (rows ?? []).map((r) => ({
    id: r.id,
    reportId: r.report_id,
    status: r.status as VideoClipStatus,
    createdAt: r.created_at,
  }));
}

/** The newest not-yet-live clip on a publication, including a failed one. */
export async function getPendingClipForReport(reportId: string): Promise<PendingClip | null> {
  return cachedPage(`clip-pending:${reportId}`, 20, async () => {
    try {
      const admin = createAdminClient();
      const { data } = await admin
        .from("video_clips")
        .select("id, report_id, status, created_at")
        .eq("report_id", reportId)
        .or("status.eq.processing,status.eq.failed,and(status.eq.ready,published_at.is.null)")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data ? pendingRows([data])[0]! : null;
    } catch {
      return null;
    }
  });
}

/**
 * Publications among these whose clip is still on the way (not failed: a
 * failed clip is the creator's to fix and is nothing a reader should wait for).
 */
export async function listPendingClipsForReports(reportIds: string[]): Promise<Map<string, PendingClip>> {
  if (reportIds.length === 0) return new Map();
  const rows = await cachedPage(`clips-pending:${[...reportIds].sort().join(",")}`, 20, async () => {
    try {
      const admin = createAdminClient();
      const { data } = await admin
        .from("video_clips")
        .select("id, report_id, status, created_at")
        .in("report_id", reportIds)
        .or("status.eq.processing,and(status.eq.ready,published_at.is.null)")
        .order("created_at", { ascending: false });
      return pendingRows(data);
    } catch {
      // Without the service role there is no way to see a pending clip; the
      // publication simply shows no video until it is live.
      return [] as PendingClip[];
    }
  });
  const out = new Map<string, PendingClip>();
  for (const c of rows) if (!out.has(c.reportId)) out.set(c.reportId, c);
  return out;
}

/** The creator's clips that are still on the way, for the profile. */
export async function listPendingClipsByCreator(creatorId: string): Promise<Map<string, PendingClip>> {
  const out = new Map<string, PendingClip>();
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("video_clips")
      .select("id, report_id, status, created_at")
      .eq("creator_id", creatorId)
      .or("status.eq.processing,and(status.eq.ready,published_at.is.null)")
      .order("created_at", { ascending: false });
    for (const c of pendingRows(data)) if (!out.has(c.reportId)) out.set(c.reportId, c);
  } catch {
    // See listPendingClipsForReports.
  }
  return out;
}
