import type { ReactNode } from "react";
import { TodayShell } from "@/components/today/today-shell";
import { TodayFaces } from "@/components/today/today-faces";
import { TodayFeed } from "@/components/today/today-feed";
import type { TodayPagePayload } from "@/lib/today/types";
import type { FeedPublication } from "@/lib/feed/types";

/**
 * Today (/home): the Stoa ETF on top, then one feed of posts in a masonry,
 * every gap the same size, posts rising in as they scroll into view. The
 * suggestion blocks (analysts to follow, sectors with something new, the
 * people posting, trending clips, the most covered names, market news) sit
 * between the posts. There is no rail: everything Today offers is in the feed.
 */
export function TodayPage({
  data,
  news,
  etf,
  faceFixture,
  watchFixture,
  framed = true,
}: {
  data: TodayPagePayload;
  news?: ReactNode;
  /** The Stoa ETF block, streamed in at the top. */
  etf?: ReactNode;
  /** Dev only: each face's recent work, so the overlay runs without a database. */
  faceFixture?: Record<string, FeedPublication[]>;
  /** Dev only: the publication behind each post, for the tap overlay. */
  watchFixture?: Record<string, FeedPublication>;
  /** False when the page already drew the Today shell and the ETF. */
  framed?: boolean;
}) {
  const faces = data.signedIn ? (
    <TodayFaces people={data.faces.people} today={data.faces.today} signedIn fixture={faceFixture} />
  ) : null;
  const blocks = data.blocks ?? { creators: [], sectors: [], trending: [], tickers: [] };

  const body = (
    <article className="today-column min-w-0 flex-1 max-md:overflow-x-clip">
      {framed ? <h1 className="sr-only">Today</h1> : null}
      {etf ? <div className="pt-2 md:pt-4">{etf}</div> : null}

      {data.feed.length ? (
        <section aria-label="Posts" className="mt-8">
          <TodayFeed
            items={data.feed}
            moves={data.moves}
            tickerTags={data.tickerTags ?? {}}
            blocks={blocks}
            signedIn={data.signedIn}
            faces={faces}
            news={news}
            watchFixture={watchFixture}
          />
        </section>
      ) : (
        <p className="t-title mt-16 text-center text-text-mute">
          Nothing has been published yet. Today fills as analysts publish.
        </p>
      )}
    </article>
  );

  return framed ? <TodayShell>{body}</TodayShell> : body;
}
