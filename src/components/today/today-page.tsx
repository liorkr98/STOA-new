import type { ReactNode } from "react";
import { TodayShell } from "@/components/today/today-shell";
import { TodayListsButton, TodaySidebar } from "@/components/today/today-sidebar";
import { TodayFaces } from "@/components/today/today-faces";
import { TodayFeed } from "@/components/today/today-feed";
import type { TodayPagePayload } from "@/lib/today/types";
import type { FeedPublication } from "@/lib/feed/types";

/**
 * Today (/home): the Stoa ETF on top, then one feed of posts in a masonry,
 * every gap the same size, posts rising in as they scroll into view.
 *
 * Signed in, the feed leads with what fits the reader. The rail of lists,
 * the faces and the wire are still drawn here until the suggestion blocks
 * that replace them land in the feed.
 */
export function TodayPage({
  data,
  news,
  etf,
  faceFixture,
}: {
  data: TodayPagePayload;
  news?: ReactNode;
  /** The Stoa ETF block, streamed in at the top. */
  etf?: ReactNode;
  /** Dev only: each face's recent work, so the overlay runs without a database. */
  faceFixture?: Record<string, FeedPublication[]>;
}) {
  return (
    <TodayShell>
      <TodaySidebar data={data.sidebar} />

      <article className="today-column min-w-0 flex-1 max-md:overflow-x-clip">
        <header className="flex items-center justify-between gap-3 pt-2 md:pt-4">
          <h1 className="sr-only">Today</h1>
          <div className="ml-auto shrink-0 md:hidden">
            <TodayListsButton data={data.sidebar} />
          </div>
        </header>

        {etf}

        {data.sidebar.signedIn ? (
          <TodayFaces
            people={data.faces.people}
            today={data.faces.today}
            signedIn
            fixture={faceFixture}
            className="mt-10"
          />
        ) : null}

        {data.feed.length ? (
          <section aria-label="Posts" className="mt-8">
            <TodayFeed items={data.feed} moves={data.moves} />
          </section>
        ) : (
          <p className="t-title mt-16 text-center text-text-mute">
            Nothing has been published yet. Today fills as analysts publish.
          </p>
        )}

        {news}
      </article>
    </TodayShell>
  );
}
