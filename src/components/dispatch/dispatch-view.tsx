import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { FadeIn } from "@/components/motion/fade-in";
import { DispatchForCreators } from "@/components/dispatch/dispatch-for-creators";
import { DispatchIssueColumns } from "@/components/dispatch/dispatch-issue-columns";
import { DispatchLead } from "@/components/dispatch/dispatch-lead";
import { DispatchMasthead } from "@/components/dispatch/dispatch-masthead";
import { DispatchVideoLead } from "@/components/dispatch/dispatch-video-lead";
import { VideoGrid } from "@/components/video/video-grid";
import type { DispatchPayload, DispatchStory, DispatchViewMode } from "@/lib/dispatch/types";
import type { VideoCardData } from "@/lib/video/card-data";
import { Card } from "@/components/ui/card";

function splitColumns(dispatch: DispatchPayload): {
  research: DispatchStory[];
  wire: DispatchStory[];
} {
  const research: DispatchStory[] = [];
  const wire: DispatchStory[] = [...dispatch.wire];

  for (const s of dispatch.secondary) {
    if (s.report.type === "short_post") wire.push(s);
    else research.push(s);
  }

  return { research, wire };
}

/**
 * Editorial front page (ref: dailydispatch.app). Wider board + issue columns
 * under the lead. Marketing `/` is a separate SaaS landing; this view is
 * `/home` and `/dispatch`.
 */
export function DispatchView({
  dispatch,
  mode,
  videoFirst = false,
  videoLead = null,
  videoSecondary = [],
}: {
  dispatch: DispatchPayload;
  mode: DispatchViewMode;
  videoFirst?: boolean;
  videoLead?: VideoCardData | null;
  videoSecondary?: VideoCardData[];
}) {
  const { personalized, cycle } = dispatch;
  const isHome = mode === "home";
  const useVideoLead = videoFirst && Boolean(videoLead);
  const hasStories =
    Boolean(dispatch.lead) ||
    dispatch.secondary.length > 0 ||
    dispatch.wire.length > 0;
  const thinHome =
    isHome &&
    personalized &&
    Boolean(dispatch.lead) &&
    dispatch.secondary.length === 0 &&
    dispatch.wire.length === 0;

  const columns = splitColumns(dispatch);

  return (
    <article
      className={
        isHome
          ? "dispatch-page dispatch-page--home gutter-x mx-auto w-full max-w-[var(--w-wide)] py-10 sm:py-14"
          : "dispatch-page dispatch-page--public gutter-x mx-auto w-full max-w-[var(--w-wide)] py-10 sm:py-14"
      }
    >
      <DispatchMasthead
        issueNumber={cycle.issueNumber}
        dateIso={cycle.date}
        readMinutes={dispatch.readMinutes}
        personalized={personalized}
        followedCount={dispatch.followedCount}
        mode={mode}
      />

      {isHome ? null : (
        <FadeIn>
          <div className="dispatch-intro mt-8 grid gap-6 border-b border-border pb-10 sm:grid-cols-2">
            <p className="font-display text-headline font-semibold leading-snug text-text sm:text-headline">
              Today&apos;s research.
            </p>
            <p className="text-body leading-relaxed text-text-mute sm:pt-1">
              A numbered daily issue. Follow analysts to get a briefing that matches what you
              read.{" "}
              <Link href="/sign-up" className="underline hover:no-underline">
                Create a free account
              </Link>{" "}
              to personalize it.
            </p>
          </div>
        </FadeIn>
      )}

      {cycle.fallbackCycle ? (
        <p className="dispatch-fallback-note mb-8 mt-6 text-center text-ticker text-text-mute">
          Quiet cycle. Showing recent highlights from your network.
        </p>
      ) : null}

      {useVideoLead && videoLead ? (
        <div className="mt-10">
          <DispatchVideoLead data={videoLead} />
        </div>
      ) : dispatch.lead ? (
        <div className="mt-10">
          <DispatchLead story={dispatch.lead} align="start" />
        </div>
      ) : hasStories ? null : (
        <p className="dispatch-section text-center text-body text-text-mute">
          No lead story in this cycle yet. Check back as analysts publish.
        </p>
      )}

      {videoFirst && videoSecondary.length > 0 ? (
        <section className="dispatch-section" aria-label="More on video">
          <div className="dispatch-kicker mb-6">
            <span>On video</span>
          </div>
          <VideoGrid videos={videoSecondary} />
        </section>
      ) : null}

      <DispatchIssueColumns
        research={columns.research}
        wire={columns.wire}
      />

      {thinHome ? (
        <Card className="dispatch-section px-5 py-6 text-center">
          <p className="text-body text-text-mute">
            Thin briefing today. Follow more analysts to fill tomorrow&apos;s issue.
          </p>
          <div className="mt-4">
            <Link href="/explore" className={buttonClass("ghost", "sm")}>
              Find analysts
            </Link>
          </div>
        </Card>
      ) : null}

      {isHome ? (
        <div className="dispatch-section text-center">
          <Link href="/explore" className={buttonClass("plain", "sm")}>
            Browse all research in Explore <span aria-hidden className="more-arrow">→</span>
          </Link>
        </div>
      ) : (
        <footer className="dispatch-end">
          <p className="dispatch-end-slug">End of issue №{cycle.issueNumber}</p>
          <p className="mt-2 text-body text-text-mute">
            Next issue tomorrow. Read it again then, or browse the archive now.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link href="/feed" className={buttonClass("ghost", "sm")}>
              Browse all research
            </Link>
            <Link href="/sign-up" className={buttonClass("ink", "sm")}>
              Get your briefing
            </Link>
          </div>
        </footer>
      )}

      {!isHome ? <DispatchForCreators /> : null}
    </article>
  );
}
