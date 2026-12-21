import { AnalystProfileView } from "@/components/profile/analyst-profile-view";
import { buildPublications, orderPublications } from "@/lib/profile/build-profile-view";
import type { VideoClip } from "@/lib/db/video-clips";
import type { Report } from "@/lib/types";

/**
 * Dev-only seeded storefront so the page can be reviewed without database
 * credentials. `?state=new` is the deliberately sparse new analyst (two
 * publications), `?state=one` a single publication, `?state=empty` none.
 * `?pinned=<id>` pins one, `?clip=processing` holds the lead's clip in
 * processing, `?viewer=self|subscribed` changes who is looking.
 * Fixture-only: fake durations, no thumbnails, no faces.
 */

const DAY = 86_400_000;
const NOW = Date.parse("2026-08-18T12:00:00Z");
const ago = (days: number) => new Date(NOW - days * DAY).toISOString();

function report(
  id: string,
  type: Report["type"],
  title: string,
  summary: string | null,
  ticker: string | null,
  daysAgo: number,
  views: number,
  body: string | null = null,
): Report {
  return {
    id,
    author_id: "fx-analyst",
    type,
    title,
    summary,
    body,
    status: "published",
    access: "free",
    price: null,
    ticker,
    likes: 0,
    views,
    comment_count: 0,
    published_at: ago(daysAgo),
    locked_at: ago(daysAgo),
    created_at: ago(daysAgo),
    position_disclosed: true,
    position_held: false,
    compensation_disclosed: true,
    compensation_tied: false,
    compensation_detail: null,
    views_certified: true,
  } as unknown as Report;
}

function clip(reportId: string, seconds: number, daysAgo: number): VideoClip {
  return {
    id: `clip-${reportId}`,
    report_id: reportId,
    creator_id: "fx-analyst",
    bunny_video_guid: `fixture-${reportId}`,
    playback_url: "",
    thumbnail_url: null,
    preview_url: null,
    caption_vtt_url: null,
    transcript: null,
    duration_seconds: seconds,
    status: "ready",
    fact_check_results: null,
    created_at: ago(daysAgo),
    published_at: ago(daysAgo),
  };
}

const LONG_BODY = "x".repeat(900);

const reports: Report[] = [
  report("r1", "video", "Broadcom: custom accelerators are outgrowing the merchant GPU story", "Two hyperscaler programs move into volume this year. Consensus still models them as lumpy project work.", "AVGO", 1, 5100, LONG_BODY),
  report("r2", "short_post", "ASML: bookings have turned, and the high-NA debate can wait", "The order book stopped falling two quarters ago.", "ASML", 3, 1200),
  report("r3", "research", "Nvidia: the networking attach is the line the model skips", "InfiniBand and Spectrum-X are compounding faster than compute, off a smaller base.", "NVDA", 4, 3200, LONG_BODY),
  report("r4", "research", "AMD: the hardware can win the benchmark and still lose the deployment", "Second source is a real procurement clause. The software stack is still why it does not convert.", "AMD", 9, 2700),
  report("r5", "research", "Applied Materials: etch intensity is the quiet part of the AI build", "More process steps per wafer, not more wafers.", "AMAT", 21, 980),
];

const stances: Record<string, Report["stance"]> = { r1: "long", r2: "long", r3: "long", r4: "short", r5: "long" };

const clips: VideoClip[] = [
  clip("r1", 17, 1),
  clip("r2", 55, 3),
  clip("r4", 240, 9),
];

const staged: Report[] = reports.map((r) => ({ ...r, stance: stances[r.id] ?? null }));

export default async function DevProfilePage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; pinned?: string; clip?: string; viewer?: string; boardroom?: string }>;
}) {
  const { state, pinned, clip: clipMode, viewer, boardroom } = await searchParams;
  const count = state === "empty" ? 0 : state === "one" ? 1 : state === "new" ? 2 : staged.length;
  const isNew = count < staged.length;
  // `?clip=processing` takes the lead's clip away and marks it as on the way,
  // the state every publication is in for the minute after publish.
  const processingId = clipMode === "processing" ? clips[0]?.report_id : undefined;

  const pubs = buildPublications({
    // The sparse states mix a video with a written piece, the usual first two.
    reports: count < staged.length ? staged.filter((r) => ["r3", "r1"].includes(r.id)).slice(0, count) : staged,
    clips: clips.filter((c) => c.report_id !== processingId),
    pendingClipIds: processingId ? new Set([processingId]) : undefined,
  });
  const ordered = orderPublications(pubs, pinned ?? null);

  return (
    <div className="mx-auto w-full max-w-[1100px] px-4 py-10">
      <AnalystProfileView
        handle={isNew ? "noa_shalev" : "helen_cho"}
        name={isNew ? "Noa Shalev" : "Helen Cho"}
        firstName={isNew ? "Noa" : "Helen"}
        initials={isNew ? "NS" : "HC"}
        avatarUrl={null}
        verified={!isNew}
        specialty={isNew ? "Israeli semiconductors" : "Semiconductors"}
        bio={
          isNew
            ? "Ten years inside a foundry supplier, none of it in public until this month."
            : "I covered the equipment cycle at a multi-manager and now write it in public."
        }
        isSelf={viewer === "self"}
        subscribed={viewer === "subscribed"}
        audienceLine={isNew ? "@noa_shalev · 48 followers" : "@helen_cho · 9.4K followers · 214 members"}
        {...ordered}
        analystId="fx-analyst"
        boardroom={
          boardroom
            ? {
                slug: "helens-boardroom",
                name: "Helen's Boardroom",
                memberCount: 1340,
                liveTitle: boardroom === "live" ? "NVDA earnings night" : null,
                latest: { title: "Why I'm still long NVDA into the print", body: "Data center guidance is the only number that matters on Wednesday.", at: "2026-12-21T15:00:00Z" },
              }
            : null
        }
        initialFollowing={false}
        isAuthed={false}
        subscribeLabel={isNew ? "Subscribe" : "Subscribe · from $12/mo"}
        plans={[]}
        balance={0}
      />
    </div>
  );
}
