import { TodayPage } from "@/components/today/today-page";
import { TodayEtf } from "@/components/today/today-etf";
import { fixtureStoaEtf } from "@/lib/stoa-etf/fixture";
import { todayDateLabel } from "@/lib/today/format";
import { InstrumentSheetProvider } from "@/components/markets/instrument-sheet";
import { getMarketNews } from "@/lib/market/yahoo-news";
import { fixturePublications } from "@/lib/dev/feed-fixtures";
import type { FeedPublication } from "@/lib/feed/types";
import { NewsBlock } from "@/components/today/today-blocks";
import type {
  TodayAnalyst,
  TodayCreatorRow,
  TodayFace,
  TodayItem,
  TodayPagePayload,
  TodaySectorTile,
  TodayTickerRow,
} from "@/lib/today/types";

/**
 * Dev-only seeded Today so the full front page can be reviewed without data.
 * Fixture-only: fictional analysts with no photos, hatched posters instead of
 * thumbnails, fake durations. Market news is real (Yahoo, no key) so its block
 * shows its true shape when the network allows. `?state=empty` renders the
 * signed-out issue: ten posts, no faces, Follow sends to sign in.
 * `?faces=quiet` is a day nobody has posted yet: the faces block falls back to
 * the most recent posters under "Recently posted".
 *
 * The faces' post times are relative to the real clock, so the coral ring can
 * be reviewed: set `stoa:today:since` in localStorage to a moment a day ago
 * and reload. Every face rings until watched through; `stoa:today:watched`
 * holds those marks, and a reload leaves them as they are.
 *
 * Tapping a face opens the stories overlay over the Feed fixtures, grouped by
 * analyst. Dana's work is written only (no clips), so the readable-card stage
 * is reviewable; signed out, every clip shows its poster and a way to sign in.
 */

const NOW = Date.parse("2026-08-18T14:00:00Z");

const XOM_THESIS =
  "For twenty years Exxon was a refiner with an exploration habit. Guyana turns that around. By 2027 a third of upstream cash flow comes from one basin with a breakeven below $35, and the market still prices the whole group on the refining cycle. The Stabroek block is adding a floating production vessel almost every year, and each one pays back in under two years at today's prices.";
const CAT_THESIS =
  "Caterpillar's order book is being read as a construction cycle. Look at what is in it: power generation for data centres, turbines and the switchgear around them. That backlog runs past the next downturn, and the screen that sorts Caterpillar with the cyclicals misses it.";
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
  item("t-s1", KAI, "research", "Exxon: Guyana's breakeven is below the number the sector multiple implies", null, { ticker: "XOM", direction: "long", sector: "Energy", hours: 4, readMinutes: 11, excerpt: XOM_THESIS }),
  item("t-s2", PRIYA, "short_post", "PayPal: branded checkout stopped shrinking, which is the only fact I needed", null, { ticker: "PYPL", direction: "long", sector: "Financials", secs: 40, hours: 5 }),
  item("t-s3", MARCUS, "research", "Tesla: energy storage cannot carry the auto multiple", null, { ticker: "TSLA", direction: "short", sector: "Autos", hours: 7 }),
];
const trending: TodayItem[] = [
  item("tr1", NOOR, "research", "Eaton: the transformer backlog is a decade, not a cycle", null, { ticker: "ETN", direction: "long", sector: "Industrials", secs: 210, hours: 6 }),
  item("tr2", DANA, "research", "Tower: specialty foundry utilisation turned before the commentary did", null, { ticker: "TSEM.TA", direction: "long", sector: "Semiconductors", secs: 36, hours: 9, stageMarker: "NEW" }),
  item("tr3", KAI, "short_post", "Chevron: the Hess integration is the work, and it is not done", null, { ticker: "CVX", direction: "hold", sector: "Energy", secs: 40, hours: 10 }),
  item("tr4", MARCUS, "research", "Caterpillar: the order book is a grid story that the cycle screen misses", null, { ticker: "CAT", direction: "long", sector: "Industrials", hours: 12, readMinutes: 8, excerpt: CAT_THESIS }),
  item("tr5", PRIYA, "research", "Visa: value-added services are the line that regulation does not touch", null, { ticker: "V", direction: "long", sector: "Financials", secs: 200, hours: 14 }),
  item("tr6", LENA, "research", "TSMC: the N2 ramp is a utilisation story, not a demand story", null, { ticker: "TSM", direction: "long", sector: "Semiconductors", secs: 210, hours: 20 }),
  item("tr7", NOOR, "research", "Deere: the agriculture downcycle is the one the screen sees", null, { ticker: "DE", direction: "long", sector: "Industrials", hours: 22 }),
  item("tr8", DANA, "short_post", "A foundry supplier's note on Kenji's Nvidia piece", null, { ticker: "NVDA", direction: "long", sector: "Semiconductors", secs: 32, hours: 26, stageMarker: "NEW" }),
  item("tr9", KAI, "research", "ConocoPhillips: the shareholder return is the operating plan, not a surplus", null, { ticker: "COP", direction: "long", sector: "Energy", hours: 30 }),
  item("tr10", MARCUS, "research", "Microsoft: Azure AI revenue has crossed the depreciation line", null, { ticker: "MSFT", direction: "long", sector: "Software", hours: 33 }),
  item("tr11", PRIYA, "research", "Coinbase: the take rate is a volume bet wearing a subscription costume", null, { ticker: "COIN", direction: "short", sector: "Financials", hours: 40 }),
  item("tr12", LENA, "research", "Arm: the royalty mix is where the model is thin", null, { ticker: "ARM", direction: "long", sector: "Semiconductors", secs: 160, hours: 44 }),
];
const more: TodayItem[] = [
  item("d1", PRIYA, "research", "Visa: value-added services are the line that regulation does not touch", null, { ticker: "V", direction: "long", sector: "Financials", secs: 180, hours: 3 }),
  item("d2", LENA, "research", "Nvidia: the networking attach is the line the model skips", null, { ticker: "NVDA", direction: "long", sector: "Semiconductors", secs: 22, hours: 8 }),
  item("d3", KAI, "short_post", "SLB: international rigs are rolling over, and the guide still assumes they are not", null, { ticker: "SLB", direction: "short", sector: "Energy", secs: 48, hours: 11 }),
  item("d4", NOOR, "research", "Eaton: the transformer backlog is a decade, not a cycle", null, { ticker: "ETN", direction: "long", sector: "Industrials", secs: 130, hours: 19 }),
  item("d5", MARCUS, "research", "JPMorgan: nothing wrong with it, and nothing to add", null, { ticker: "JPM", direction: "hold", sector: "Financials", secs: 42, hours: 27 }),
  item("l1", DANA, "research", "Israeli banks: the deposit number nobody models", null, { ticker: "LUMI.TA", direction: "long", sector: "Financials", hours: 3, access: "subscribers", locked: true }),
  item("l2", LENA, "research", "ASML: the High-NA order book, line by line", null, { ticker: "ASML", direction: "long", sector: "Semiconductors", secs: 400, hours: 19, access: "paid", price: 12, locked: true }),
];
// The feed, the way the real page ranks it.
const feed: TodayItem[] = [lead, ...secondary, ...trending, ...more];
const moves: Record<string, number> = {
  NVDA: 2.14, XOM: -0.62, PYPL: 0.71, TSLA: -1.02, ETN: 1.4, CVX: -0.38, CAT: 0.55, V: 0.52, TSM: 1.21,
  DE: 0.64, COP: 0.29, MSFT: 0.33, COIN: -2.4, ARM: 1.85, SLB: -1.12, JPM: 0.12,
};

const tickerTags: Record<string, string> = {
  NVDA: "In the Stoa ETF", TSLA: "Earnings tomorrow", COIN: "Down 5% today", ARM: "Near 1-year high",
  XOM: "In the Stoa ETF", SLB: "Near 1-year low", MSFT: "Earnings in 4 days",
};

const creator = (a: TodayAnalyst, marker: TodayCreatorRow["marker"] = null): TodayCreatorRow => ({
  id: `fx-${a.handle}`, handle: a.handle, displayName: a.displayName, avatarUrl: null, beat: a.specialty ?? null, marker, followed: false,
});
const tick = (symbol: string, company: string, price: number, changePercent: number, publications: number): TodayTickerRow => ({
  symbol, company, price, changePercent, publications,
});

/** Sectors with something in the last 24 hours, the way the real page counts them. */
function sectorTiles(items: TodayItem[]): TodaySectorTile[] {
  const map = new Map<string, TodaySectorTile>();
  for (const it of items) {
    if (!it.sector || Date.parse(it.publishedAt ?? "") < NOW - 24 * 3_600_000) continue;
    const t = map.get(it.sector) ?? { name: it.sector, fresh: 0, faces: [] };
    t.fresh += 1;
    if (!t.faces.some((f) => f.id === it.author.id) && t.faces.length < 3) t.faces.push(it.author);
    map.set(it.sector, t);
  }
  return [...map.values()].sort((a, b) => b.fresh - a.fresh).slice(0, 6);
}

export default async function DevTodayPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string; faces?: string }>;
}) {
  const { state, faces: facesMode } = await searchParams;
  const signedOut = state === "empty";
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
    signedIn: !signedOut,
    faces: { today: !quiet, people },
    feed: signedOut ? feed.slice(0, 10) : feed,
    moves,
    tickerTags,
    blocks: {
      creators: [creator(DANA, "NEW"), creator(NOOR, "TRENDING"), creator(KAI), creator(MARCUS, "NEW"), creator(PRIYA), creator(LENA, "TRENDING")],
      sectors: sectorTiles(feed),
      trending: [lead, trending[0], trending[1], secondary[1]],
      tickers: [
        tick("NVDA", "Nvidia", 142.18, 2.14, 41),
        tick("TSLA", "Tesla", 402.55, -1.02, 27),
        tick("MSFT", "Microsoft", 447.9, 0.33, 22),
        tick("XOM", "Exxon Mobil", 112.4, -0.62, 19),
        tick("V", "Visa", 318.06, 0.52, 17),
        tick("TSEM", "Tower Semiconductor", 56.3, 3.2, 12),
      ],
    },
  };

  return (
    <InstrumentSheetProvider>
      <div className="mx-auto w-full max-w-[var(--w-wide)] px-5 py-8">
        <TodayPage
          data={data}
          faceFixture={faceFixture}
          watchFixture={watchFor(feed, signedOut)}
          news={<NewsBlock items={news} />}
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

/**
 * The publication behind each post, for the tap overlay: a Feed fixture's
 * clip under the post's own words and analyst, or no clip for written work.
 * Signed out, clips are gated.
 */
function watchFor(items: TodayItem[], signedOut: boolean): Record<string, FeedPublication> {
  const clips = fixturePublications().filter((p) => p.clipId);
  const out: Record<string, FeedPublication> = {};
  items.forEach((it, i) => {
      const base = clips[i % clips.length];
      const pub: FeedPublication = {
        ...base,
        id: it.reportId,
        headline: it.headline,
        deck: it.deck,
        ticker: it.ticker,
        direction: it.direction,
        sector: it.sector ?? null,
        typeLabel: it.type === "research" ? "THESIS" : "VIDEO",
        analyst: { id: it.author.id, handle: it.author.handle, displayName: it.author.displayName, avatarUrl: null },
        publishedAt: it.publishedAt ?? base.publishedAt,
        followingAnalyst: false,
      };
      const written: FeedPublication = {
        ...pub,
        clipId: null,
        embedUrl: null,
        playbackUrl: null,
        thumbnailUrl: null,
        captionUrl: null,
        durationSeconds: 0,
        videoEdit: null,
      };
      out[it.reportId] = !it.thumb
        ? written
        : signedOut
          ? { ...pub, clipId: null, embedUrl: null, playbackUrl: null, captionUrl: null, watchGated: true }
          : pub;
    });
  return out;
}

