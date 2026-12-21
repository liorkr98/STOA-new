import type { Metadata } from "next";
import Link from "next/link";
import { Clapperboard } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { FeedSurface } from "@/components/feed/feed-surface";
import { VisitorFeed } from "@/components/feed/visitor-feed";
import { attachViewerSocial } from "@/lib/feed/build-publications";
import { postFeedComment } from "@/app/actions/feed";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/db/auth";
import { loadViewerContext } from "@/lib/ranking/context";
import { loadFeedPage, recordFeedImpressions } from "@/lib/feed/assemble-feed";

export const metadata: Metadata = { title: "Feed" };

/**
 * The Feed: the only video discovery surface in the product.
 *
 * It is a full-screen vertical reader, one publication per viewport. There are
 * no tabs, no layout toggle and no text mosaic: a publication reaches this
 * surface because it has a clip, and the clip is the point. Everything the old
 * text listing did is Explore's job now, which is the wall you scan rather than
 * the reader you fall into.
 *
 * `?at=<publication id>` opens partway in, which is how an Explore tile hands
 * over: the reader taps a face on the wall and lands on that face here.
 *
 * Order comes from the Feed ranker (likes, comments, completion, click-through,
 * watchlist, recency). Not recency alone.
 *
 * **Visitors get three.** Streaming video is the most expensive thing the
 * product does per view, so a signed-out visitor is sent the first three
 * publications and nothing more: the page data holds three, and where the
 * fourth would be the visitor meets the wall (Join Stoa, Log in), which
 * returns them here. Signed in, the Feed is unchanged.
 */
export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ at?: string; t?: string }>;
}) {
  const sessionId = crypto.randomUUID();
  const [atParams, userId] = await Promise.all([searchParams, getSessionUserId()]);
  const { at } = atParams;
  const startSeconds = at && /^\d{1,5}$/.test(atParams.t ?? "") ? Number(atParams.t) : null;

  const [assembled, viewer] = await Promise.all([
    loadFeedPage({ userId, at }),
    userId ? loadViewerContext() : Promise.resolve(null),
  ]);
  if (assembled.missingRequested && at) redirect(`/report/${at}`);

  const withSocial = await attachViewerSocial(
    assembled.publications,
    userId,
    viewer ? [...viewer.followedAnalystIds] : undefined,
  );
  recordFeedImpressions(sessionId, userId, assembled);

  if (withSocial.length === 0) {
    return (
      <div className="mx-auto w-full max-w-[var(--w-standard)]">
        <EmptyState
          icon={<Clapperboard size={32} />}
          title="Nothing to watch yet"
          body="Analysts are still recording. Once a publication carries a clip it appears here."
          action={
            <Link href="/explore" className={buttonClass("ghost", "md")}>
              Open Explore
            </Link>
          }
        />
      </div>
    );
  }

  const startIndex = at ? Math.max(0, withSocial.findIndex((p) => p.id === at)) : 0;

  if (!userId) {
    return (
      <div className="breakout-main breakout-under-tabs h-full min-h-0">
        <VisitorFeed publications={withSocial} startIndex={startIndex} />
      </div>
    );
  }

  return (
    <div className="breakout-main breakout-under-tabs h-full min-h-0">
      <FeedSurface
        publications={withSocial}
        startIndex={startIndex}
        startSeconds={startSeconds}
        canAct
        onPost={postFeedComment}
        sessionId={sessionId}
      />
    </div>
  );
}
