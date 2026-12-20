import { TodayPage } from "@/components/today/today-page";
import { TodayEtf } from "@/components/today/today-etf";
import { fixtureStoaEtf } from "@/lib/stoa-etf/fixture";
import { todayDateLabel } from "@/lib/today/format";
import { InstrumentSheetProvider } from "@/components/markets/instrument-sheet";
import { getMarketNews } from "@/lib/market/yahoo-news";
import { fixturePublications } from "@/lib/dev/feed-fixtures";
import type { FeedPublication } from "@/lib/feed/types";
import type {
  TodayAnalyst,
  TodayCreatorRow,
  TodayDeskItem,
  TodayFace,
  TodayItem,
  TodayPagePayload,
  TodayTickerRow,
} from "@/lib/today/types";

/**
 * Dev-only seeded Today so the full front page can be reviewed without data.
 * Fixture-only: fictional analysts with no photos, hatched posters instead of
 * thumbnails, fake durations. Market news is real (Yahoo, no key) so the band
 * shows its true shape. `?state=empty` renders the signed-out, no-desk issue.
 *
 * `?lead=written` swaps in a lead with no clip, which is the case the real page
 * only reaches when the day's strongest publication happens to be written. Both
 * branches of the poster rule are then reviewable here rather than waiting for
 * the data to produce one. `?faces=quiet` is a day nobody has posted yet: the
 * row falls back to the most recent posters under "Recently posted".
 *
 * The faces' post times are relative to the real clock, so the coral ring can
 * be reviewed: set `stoa:today:since` in localStorage to a moment a day ago
 * and reload. Every face rings until watched through; `stoa:today:watched`
 * holds those marks, and a reload leaves them as they are.
 *
 * Tapping a face opens the stories overlay over the Feed fixtures, grouped by
 * analyst. Dana's work is written only (no clips), so the readable-card stage
 * is reviewable; `?state=empty` is signed out, where every clip shows its
 * poster and a way to sign in.
 */

const NOW = Date.parse("2026-08-18T14:00:00Z");
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

// Fixture ids are the handle: stable, so the placeholder colour is stable here too.
const analyst = (name: string, handle: string, specialty: string | null): TodayAnalyst => ({
  id: handle, handle, displayName: name, avatarUrl: null, specialty,
});
const LENA = analyst("Kenji Mori", "kenji_mori", "Semiconductors");
const KAI = analyst("Jonah Ellis", "jonah_ellis", "Energy");
const MARCUS = analyst("Marcus Webb", "marcus_webb", "Generalist");
const PRIYA = analyst("Priya Raman", "priya_raman", "Payments");
const NOOR = analyst("Mira Solberg", "mira_solberg", "Grid equipment");
const DANA = analyst("Noa Shalev", "noa_shalev", "Israeli semiconductors");

function item(
  id: string,
  by: TodayAnalyst,
  type: TodayItem["type"],
  headline: string,
  deck: string | null,
  extra: Partial<TodayItem> & { hours?: number; secs?: number } = {},
): TodayItem {
  const { hours = 3, secs, ...rest } = extra;
  const badge = [secs ? "Video" : null, type === "research" ? "Thesis" : null].filter(Boolean) as string[];
  return {
    reportId: id,
    type,
    ticker: null,
    direction: null,
    contentBadge: badge.length ? badge : ["Note"],
    headline,
    deck,
    author: by,
    publishedAt: hoursAgo(hours),
    access: "free",
    price: null,
    saved: false,
    thumb: secs ? { thumbnailUrl: null, durationSeconds: secs } : null,
    themeTag: null,
    stageMarker: null,
    sector: null,
    ...rest,
  };
}

const lead = item("t-lead", LENA, "research", "Nvidia: power, not wafers, is gating the next leg", "Packaging slots and substation queues are setting the delivery schedule.", {
  ticker: "NVDA", direction: "long", sector: "Semiconductors", secs: 22, hours: 2, stageMarker: "TRENDING",
});
const secondary = [
  item("t-s1", KAI, "research", "Exxon: Guyana's breakeven is below the number the sector multiple implies", null, { ticker: "XOM", direction: "long", sector: "Energy", hours: 4 }),
  item("t-s2", PRIYA, "short_post", "PayPal: branded checkout stopped shrinking, which is the only fact I needed", null, { ticker: "PYPL", direction: "long", sector: "Financials", secs: 40, hours: 5 }),
  item("t-s3", MARCUS, "research", "Tesla: energy storage cannot carry the auto multiple", null, { ticker: "TSLA", direction: "short", sector: "Autos", hours: 7 }),
];
const trending: TodayItem[] = [
  item("tr1", NOOR, "research", "Eaton: the transformer backlog is a decade, not a cycle", null, { ticker: "ETN", direction: "long", sector: "Industrials", secs: 210, hours: 6 }),
  item("tr2", DANA, "research", "Tower: specialty foundry utilisation turned before the commentary did", null, { ticker: "TSEM.TA", direction: "long", sector: "Semiconductors", secs: 36, hours: 9, stageMarker: "NEW" }),
  item("tr3", KAI, "short_post", "Chevron: the Hess integration is the work, and it is not done", null, { ticker: "CVX", direction: "hold", sector: "Energy", secs: 40, hours: 10 }),
  item("tr4", MARCUS, "research", "Caterpillar: the order book is a grid story that the cycle screen misses", null, { ticker: "CAT", direction: "long", sector: "Industrials", hours: 12 }),
  item("tr5", PRIYA, "research", "Visa: value-added services are the line that regulation does not touch", null, { ticker: "V", direction: "long", sector: "Financials", secs: 200, hours: 14 }),
  item("tr6", LENA, "research", "TSMC: the N2 ramp is a utilisation story, not a demand story", null, { ticker: "TSM", direction: "long", sector: "Semiconductors", secs: 210, hours: 20 }),
  item("tr7", NOOR, "research", "Deere: the agriculture downcycle is the one the screen sees", null, { ticker: "DE", direction: "long", sector: "Industrials", hours: 22 }),
  item("tr8", DANA, "short_post", "A foundry supplier's note on Kenji's Nvidia piece", null, { ticker: "NVDA", direction: "long", sector: "Semiconductors", secs: 32, hours: 26, stageMarker: "NEW" }),
  item("tr9", KAI, "research", "ConocoPhillips: the shareholder return is the operating plan, not a surplus", null, { ticker: "COP", direction: "long", sector: "Energy", hours: 30 }),
  item("tr10", MARCUS, "research", "Microsoft: Azure AI revenue has crossed the depreciation line", null, { ticker: "MSFT", direction: "long", sector: "Software", hours: 33 }),
  item("tr11", PRIYA, "research", "Coinbase: the take rate is a volume bet wearing a subscription costume", null, { ticker: "COIN", direction: "short", sector: "Financials", hours: 40 }),
  item("tr12", LENA, "research", "Arm: the royalty mix is where the model is thin", null, { ticker: "ARM", direction: "long", sector: "Semiconductors", secs: 160, hours: 44 }),
];
const desk: TodayDeskItem[] = [
  { ...item("d1", PRIYA, "research", "Visa: value-added services are the line that regulation does not touch", null, { ticker: "V", direction: "long", secs: 180, hours: 3 }), relationship: "member" },
  { ...item("d2", LENA, "research", "Nvidia: the networking attach is the line the model skips", null, { ticker: "NVDA", direction: "long", secs: 22, hours: 8 }), relationship: "following" },
  { ...item("d3", KAI, "short_post", "SLB: international rigs are rolling over, and the guide still assumes they are not", null, { ticker: "SLB", direction: "short", secs: 48, hours: 11 }), relationship: "member" },
  { ...item("d4", NOOR, "research", "Eaton: the transformer backlog is a decade, not a cycle", null, { ticker: "ETN", direction: "long", secs: 130, hours: 19 }), relationship: "following" },
  { ...item("d5", MARCUS, "research", "JPMorgan: nothing wrong with it, and nothing to add", null, { ticker: "JPM", direction: "hold", secs: 42, hours: 27 }), relationship: "following" },
];
// The bands under the lead: four clips, the lead's sector, the written pieces.
const minute = [secondary[1], trending[0], trending[2], trending[5]];
const cluster = { label: "Semiconductors", items: [trending[1], trending[4], trending[10]] };
const reading = [secondary[0], secondary[2], trending[3], trending[6]];
// The feed: everything above in one stream, the way the real page ranks it.
const feed: TodayItem[] = [lead, ...secondary, ...trending, ...desk.slice(2)];
const moves: Record<string, number> = {
  NVDA: 2.14, XOM: -0.62, PYPL: 0.71, TSLA: -1.02, ETN: 1.4, CVX: -0.38, CAT: 0.55, V: 0.52, TSM: 1.21,
  DE: 0.64, COP: 0.29, MSFT: 0.33, COIN: -2.4, ARM: 1.85, SLB: -1.12, JPM: 0.12,
};

const creator = (a: TodayAnalyst, marker: TodayCreatorRow["marker"] = null, followed = false): TodayCreatorRow => ({
  id: `fx-${a.handle}`, handle: a.handle, displayName: a.displayName, avatarUrl: null, marker, followed,
});
const tick = (symbol: string, price: number, publications: number): TodayTickerRow => ({
  symbol, price, changePercent: null, publications,
});

export default async function DevTodayPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; lead?: string; faces?: string }>;
}) {
  const { state, lead: leadMode, faces: facesMode } = await searchParams;
  const signedOut = state === "empty";
  // The same lead with its clip taken away, so the no-video branch is reviewable.
  // The VIDEO badge goes with it: on the real page the badge is computed from
  // whether a clip exists, so leaving it here would show a state the product
  // cannot actually produce.
  // `?lead=processing` is the minute after publish: the clip exists and is
  // being prepared, so the frame stays and says so rather than vanishing.
  const activeLead =
    leadMode === "written"
      ? { ...lead, thumb: null, contentBadge: lead.contentBadge.filter((b) => b !== "Video") }
      : leadMode === "processing"
        ? { ...lead, thumb: { thumbnailUrl: null, durationSeconds: 0, processing: true } }
        : lead;
  const news = await getMarketNews(10);
  const quiet = facesMode === "quiet";
  // Held to the hour so a reload does not look like everyone posting again.
  // eslint-disable-next-line react-hooks/purity -- a fixture page, rendered on request
  const clock = Math.floor(Date.now() / 3_600_000) * 3_600_000;
  const face = (a: TodayAnalyst, hours: number): TodayFace => ({
    ...a,
    lastPublishedAt: new Date(clock - (quiet ? hours + 30 : hours) * 3_600_000).toISOString(),
  });
  const people = [face(LENA, 0.5), face(KAI, 1.5), face(PRIYA, 3), face(MARCUS, 5), face(NOOR, 7), face(DANA, 11)];
  const faceFixture = storiesFor(people, signedOut);

  const data: TodayPagePayload = {
    dateISO: "2026-08-18",
    publishedToday: quiet ? 0 : 14,
    personalized: !signedOut,
    lead: activeLead,
    faces: { today: !quiet, people },
    minute,
    desk: signedOut ? [] : desk,
    cluster,
    reading,
    feed: signedOut ? feed.slice(0, 10) : feed,
    moves,
    news,
    sidebar: {
      // Followed flags mirror the desk below: PRIYA and KAI are memberships,
      // LENA, NOOR and MARCUS are follows, so their rows in Trending and
      // Popular carry no button while DANA's does.
      trendingCreators: [creator(LENA, "TRENDING", !signedOut), creator(DANA, "NEW"), creator(NOOR, null, !signedOut), creator(KAI, null, !signedOut), creator(PRIYA, null, !signedOut)],
      popularCreators: [creator(PRIYA, null, !signedOut), creator(LENA, null, !signedOut), creator(MARCUS, null, !signedOut), creator(KAI, null, !signedOut), creator(NOOR, null, !signedOut), creator(DANA, "NEW")],
      trendingTickers: [tick("NVDA", 178.4, 2.1), tick("AVGO", 214.6, 1.4), tick("MSFT", 428.2, 0.8), tick("AMZN", 198.5, 1.1), tick("LLY", 812.0, 0.6), tick("XOM", 118.3, -0.4)],
      popularTickers: [tick("NVDA", 131.42, 41), tick("AAPL", 229.8, 27), tick("MSFT", 418.2, 22), tick("AMD", 158.9, 19), tick("TSLA", 244.6, 17), tick("AMZN", 186.1, 12), tick("META", 512.4, 11)],
      memberships: signedOut ? [] : [creator(PRIYA, null, true), creator(KAI, null, true)],
      following: signedOut ? [] : [creator(LENA, null, true), creator(NOOR, null, true), creator(MARCUS, null, true)],
      signedIn: !signedOut,
    },
  };

  return (
    <InstrumentSheetProvider>
      <div className="mx-auto w-full max-w-[var(--w-wide)] px-5 py-8">
        <TodayPage
          data={data}
          faceFixture={faceFixture}
          etf={<TodayEtf etf={fixtureStoaEtf({ showcase: false })} dateLabel={todayDateLabel(data.dateISO)} />}
        />
      </div>
    </InstrumentSheetProvider>
  );
}

/**
 * Each face's recent work from the Feed fixtures, newest first, at most four.
 * Dana's pieces lose their clips (written work); signed out, every clip is
 * gated the way the real action gates it.
 */
function storiesFor(people: TodayFace[], signedOut: boolean): Record<string, FeedPublication[]> {
  const all = fixturePublications();
  const out: Record<string, FeedPublication[]> = {};
  for (const p of people) {
    // Dated back from the face's own last post, the way the real row and its work agree.
    const newest = Date.parse(p.lastPublishedAt);
    out[p.id] = all
      .filter((pub) => pub.analyst.handle === p.handle)
      .slice(0, 4)
      .map((pub, i) => ({ ...pub, publishedAt: new Date(newest - i * 9 * 3_600_000).toISOString() }))
      .map((pub) => {
        if (p.handle === DANA.handle) {
          return { ...pub, clipId: null, embedUrl: null, playbackUrl: null, thumbnailUrl: null, captionUrl: null, durationSeconds: 0, videoEdit: null, typeLabel: "THESIS" as const, deck: pub.deck ?? "Written for the page: the argument, the numbers behind it and what would change the view." };
        }
        if (signedOut) return { ...pub, clipId: null, embedUrl: null, playbackUrl: null, captionUrl: null, watchGated: true };
        return pub;
      });
  }
  return out;
}
