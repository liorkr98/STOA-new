import { callTimeframeLabel } from "@/lib/compose/call";
import "server-only";

import { getProfilesByIds, listAnalystsByFollowers } from "@/lib/db/profiles";
import {
  countPublishedBetween,
  getReportsByIds,
  listPublishedByAuthors,
  listPublishedByTickers,
  listRecentPublished,
  tickerCoverage,
} from "@/lib/db/reports";
import { engagedReportIds } from "@/lib/db/history";
import { emptyViewerContext, loadViewerContext } from "@/lib/ranking/context";
import { listTickerRows } from "@/lib/db/tickers";
import { listPendingClipsForReports, listVideoClipCards } from "@/lib/db/video-clips";
import { subscribedAnalystIds } from "@/lib/db/social";
import { getQuotesBatch } from "@/lib/engine/market";
import { themeLabel } from "@/lib/tags/taxonomy";
import { reportIdsWithCards } from "@/lib/db/publication-cards";
import { getCycleWindow } from "@/lib/dispatch/cycle";
import { storyDek, storyHeadline } from "@/lib/dispatch/ranking";
import { cachedPage } from "@/lib/cache/page";
import { marketTagsFor } from "@/lib/today/market-tags";
import { mixVideoFirst } from "@/lib/today/video-mix";
import {
  medianRate,
  publicationAttention,
  stageFor,
  trendingScore,
  visibleStageMarker,
  type AttentionSample,
} from "@/lib/lifecycle/stages";
import type { Profile, Report } from "@/lib/types";
import type { VideoClipCard } from "@/lib/db/video-clips";
import type {
  StageMarker,
  TodayAnalyst,
  TodayCreatorRow,
  TodayFace,
  TodayItem,
  TodayPagePayload,
  TodaySectorTile,
  TodayTickerRow,
} from "@/lib/today/types";
import { stanceChips } from "@/lib/db/publication-row";
import { bodyWords, readMinutes } from "@/lib/reports/reading";
import { companyName } from "@/lib/format";


function toAnalyst(profile: Profile): TodayAnalyst {
  return {
    id: profile.id,
    handle: profile.handle,
    displayName: profile.display_name,
    avatarUrl: profile.avatar_url,
    specialty: profile.profile_config?.specialty?.trim() || null,
  };
}

/**
 * The content badge states exactly what is stored: a ready clip, a written
 * thesis, an evidence stack. Nothing is claimed that a reader
 * cannot then find.
 */
export function honestBadge(report: Report, hasVideo: boolean, hasCards = false): string[] {
  const badge: string[] = [];
  if (hasVideo) badge.push("Video");
  if (report.type === "research" || (report.body?.length ?? 0) > 600) badge.push("Thesis");
  if (hasCards) badge.push("Cards");
  if (report.call_timeframe) badge.unshift("Call");
  if (badge.length === 0) badge.push("Note");
  return badge;
}

interface Ctx {
  clipsByReport: Map<string, VideoClipCard>;
  /** Publications whose clip exists but is not live yet. */
  pendingClipIds: Set<string>;
  sectorByTicker: Map<string, string | null>;
  cardIds: Set<string>;
  markerByReport: Map<string, StageMarker>;
  markerByAuthor: Map<string, StageMarker>;
}

function toItem(report: Report, ctx: Ctx): TodayItem | null {
  if (!report.author) return null;
  const clip = ctx.clipsByReport.get(report.id) ?? null;
  const pending = !clip && ctx.pendingClipIds.has(report.id);
  const chips = stanceChips(report);
  const pubMarker = ctx.markerByReport.get(report.id) ?? null;
  const authorMarker = ctx.markerByAuthor.get(report.author_id) ?? null;
  return {
    reportId: report.id,
    type: report.type,
    // The publication's own stance: its ticker, and a direction when it declares one.
    ticker: chips.ticker,
    direction: chips.direction,
    contentBadge: honestBadge(report, Boolean(clip) || pending, ctx.cardIds.has(report.id)),
    callTimeframe: callTimeframeLabel(report.call_timeframe),
    headline: storyHeadline(report),
    deck: storyDek(report),
    author: toAnalyst(report.author),
    publishedAt: report.published_at ?? report.created_at,
    access: report.access,
    price: report.price,
    saved: false,
    thumb: clip
      ? { thumbnailUrl: clip.thumbnail_url, durationSeconds: clip.duration_seconds }
      : pending
        ? { thumbnailUrl: null, durationSeconds: 0, processing: true }
        : null,
    // Tickerless items anchor on the publication's stored theme tag.
    themeTag: chips.ticker ? null : themeLabel(report),
    sector: (() => {
      const sym = report.ticker?.toUpperCase();
      return sym ? ctx.sectorByTicker.get(sym) ?? null : null;
    })(),
    stageMarker: pubMarker === "TRENDING" || authorMarker === "TRENDING" ? "TRENDING" : (pubMarker ?? authorMarker),
    readMinutes: report.type === "research" ? readMinutes(report.body) : null,
    excerpt: report.type === "research" && report.access === "free" ? excerptOf(report.body) : null,
  };
}

/** How much of a free thesis Today carries: enough for a card and the words beside a clip. */
const EXCERPT_CHARS = 900;

/** The opening of a body as plain text, cut at a word, or null when there is none. */
export function excerptOf(body: string | null | undefined): string | null {
  const words = bodyWords(body).replace(/\s+/g, " ").trim();
  if (!words) return null;
  if (words.length <= EXCERPT_CHARS) return words;
  const cut = words.slice(0, EXCERPT_CHARS);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), EXCERPT_CHARS - 40)).trimEnd()}…`;
}

function sampleFor(report: Report): AttentionSample {
  return {
    since: report.published_at ?? report.created_at,
    total: publicationAttention({ views: report.views ?? 0, likes: report.likes ?? 0, comments: report.comment_count ?? 0 }),
  };
}

function creatorSample(profile: Profile, publications: number): AttentionSample {
  return { since: profile.created_at, total: profile.followers_count ?? 0, publications };
}

function creatorRow(p: Profile, marker: StageMarker, followed: boolean): TodayCreatorRow {
  return {
    id: p.id,
    handle: p.handle,
    displayName: p.display_name,
    avatarUrl: p.avatar_url,
    beat: p.profile_config?.specialty?.trim() || null,
    marker,
    followed,
  };
}

/**
 * What Today fits a signed-in reader's shelves to. `follows` is what they
 * chose: analysts they follow or pay, their tickers, their sectors and
 * themes. `taste` is what they spent time on: the analysts, tickers, sectors
 * and themes of pieces they watched, liked, saved or bought. Used only to
 * pick and order; nothing about it is ever shown.
 */
interface Fit {
  analysts: ReadonlySet<string>;
  tickers: ReadonlySet<string>;
  sectors: ReadonlySet<string>;
  tasteAnalysts: ReadonlySet<string>;
  tasteTickers: ReadonlySet<string>;
  tasteSectors: ReadonlySet<string>;
  seen: ReadonlySet<string>;
}

const lower = (s: string | null | undefined) => (s ? s.toLowerCase() : null);

function followsMatch(it: TodayItem, fit: Fit): number {
  let n = 0;
  if (fit.analysts.has(it.author.id)) n += 3;
  if (it.ticker && fit.tickers.has(it.ticker.toUpperCase())) n += 2;
  const sector = lower(it.sector);
  const theme = lower(it.themeTag);
  if ((sector && fit.sectors.has(sector)) || (theme && fit.sectors.has(theme))) n += 1;
  return n;
}

function tasteMatch(it: TodayItem, fit: Fit): number {
  let n = 0;
  if (fit.tasteAnalysts.has(it.author.id)) n += 1;
  if (it.ticker && fit.tasteTickers.has(it.ticker.toUpperCase())) n += 1;
  const sector = lower(it.sector);
  const theme = lower(it.themeTag);
  if ((sector && fit.tasteSectors.has(sector)) || (theme && fit.tasteSectors.has(theme))) n += 1;
  return n;
}

/**
 * The items that fit, best fit first and newest within a tie. Pieces the
 * reader already spent time on are left out: the shelf is for what is next.
 */
function fitted(candidates: TodayItem[], fit: Fit): TodayItem[] {
  return candidates
    .filter((it) => !fit.seen.has(it.reportId))
    .map((it) => ({ it, n: followsMatch(it, fit) + tasteMatch(it, fit) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || Date.parse(b.it.publishedAt ?? "") - Date.parse(a.it.publishedAt ?? ""))
    .map((x) => x.it);
}

/** Something the reader can play right here: a ready clip that is not behind a join. */
const watchable = (it: TodayItem) => Boolean(it.thumb && !it.thumb.processing && !it.locked);

/** The most posts Today's feed carries, and how many of the first come from what fits the reader. */
const FEED_POSTS = 48;
const FITTED_POSTS = 12;

/**
 * Builds the whole Today front page. Signed-out readers get the platform-wide
 * issue: no faces, the general feed and the general suggestions.
 */
export async function buildTodayPage(userId: string | null): Promise<TodayPagePayload> {
  if (!userId) return cachedPage("today-public:v2", 20, () => assembleTodayPage(null));
  return assembleTodayPage(userId);
}

async function assembleTodayPage(userId: string | null): Promise<TodayPagePayload> {
  const now = Date.now();
  const cycle = getCycleWindow();
  const dateISO = cycle.dateIso;

  const [pool, clips, analysts, coverage, publishedToday, subscribedIds, viewer, historyIds] =
    await Promise.all([
      listRecentPublished(120),
      listVideoClipCards(120),
      listAnalystsByFollowers(40),
      tickerCoverage(),
      countPublishedBetween(cycle.start, cycle.end),
      userId ? subscribedAnalystIds(userId) : Promise.resolve([] as string[]),
      userId ? loadViewerContext() : Promise.resolve(emptyViewerContext()),
      userId ? engagedReportIds(userId) : Promise.resolve([] as string[]),
    ]);
  const followedIds = userId ? [...viewer.followedAnalystIds] : [];

  const deskAuthorIds = [...new Set([...subscribedIds, ...followedIds])];
  const poolSymbols = [
    ...new Set(pool.map((r) => r.ticker?.toUpperCase()).filter((s): s is string => Boolean(s))),
  ];
  const popularSyms = Object.entries(coverage)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([s]) => s.toUpperCase());

  const clipsByReport = new Map<string, VideoClipCard>();
  for (const c of clips) if (!clipsByReport.has(c.report_id)) clipsByReport.set(c.report_id, c);
  // Videos the newest publications do not reach, so a run of written posts
  // cannot push video out of the feed.
  const poolIds = new Set(pool.map((r) => r.id));
  const olderClips = [...clipsByReport.values()].filter((c) => !poolIds.has(c.report_id)).slice(0, FEED_POSTS);
  const olderClipSymbols = olderClips.flatMap((c) => (c.report?.ticker ? [c.report.ticker.toUpperCase()] : []));

  // Quotes feed the post tags and the covered names. Start them now so they
  // overlap the rest of the page instead of holding it at the end.
  const quoteSamples = new Map(pool.map((r) => [r.id, sampleFor(r)]));
  const tickerTrend = new Map<string, number>();
  const tickerPubs = new Map<string, number>();
  for (const r of pool) {
    const sym = r.ticker?.toUpperCase();
    if (!sym) continue;
    tickerPubs.set(sym, (tickerPubs.get(sym) ?? 0) + 1);
    const s = trendingScore(quoteSamples.get(r.id)!, now);
    if (s > 0) tickerTrend.set(sym, (tickerTrend.get(sym) ?? 0) + s);
  }
  const trendingSyms = [...tickerTrend.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([s]) => s);
  const quoteSyms = [...new Set([...popularSyms, ...trendingSyms, ...poolSymbols.slice(0, 48), ...olderClipSymbols])];
  const quotesPromise = quoteSyms.length
    ? getQuotesBatch(quoteSyms, { fetchBenchmark: false }).catch(() => new Map())
    : Promise.resolve(new Map());

  const [olderVideos, deskReports, tickerReports, historyReports, deskProfiles, poolTickerRows, cardIds, pendingClipMap] =
    await Promise.all([
      getReportsByIds(olderClips.map((c) => c.report_id)),
      listPublishedByAuthors(deskAuthorIds, 30),
      listPublishedByTickers([...viewer.watchlistTickers], 30),
      getReportsByIds(historyIds.slice(0, 80)),
      getProfilesByIds(deskAuthorIds),
      listTickerRows([...new Set([...poolSymbols, ...popularSyms])]),
      reportIdsWithCards([...pool.map((r) => r.id), ...olderClips.map((c) => c.report_id)], { sessionless: true }),
      listPendingClipsForReports(pool.map((r) => r.id).filter((id) => !clipsByReport.has(id))),
    ]);

  const candidates = [...pool, ...olderVideos];
  const deskSymbols = [
    ...new Set(
      [...olderVideos, ...deskReports, ...tickerReports, ...historyReports]
        .map((r) => r.ticker?.toUpperCase())
        .filter((s): s is string => typeof s === "string" && s.length > 0 && !poolSymbols.includes(s)),
    ),
  ];
  const extraTickerRows = deskSymbols.length ? await listTickerRows(deskSymbols) : [];

  const sectorByTicker = new Map<string, string | null>();
  for (const row of [...poolTickerRows, ...extraTickerRows]) sectorByTicker.set(row.symbol.toUpperCase(), row.sector);

  // Lifecycle stages for publications and creators, from the same pool.
  const pubSamples = new Map(pool.map((r) => [r.id, sampleFor(r)]));
  const pubMedian = medianRate([...pubSamples.values()], now);
  const markerByReport = new Map<string, StageMarker>();
  for (const [id, s] of pubSamples) markerByReport.set(id, visibleStageMarker(stageFor(s, "publication", pubMedian, now)));

  for (const r of olderVideos) {
    const s = sampleFor(r);
    pubSamples.set(r.id, s);
    markerByReport.set(r.id, visibleStageMarker(stageFor(s, "publication", pubMedian, now)));
  }

  const pubCountByAuthor = new Map<string, number>();
  for (const r of pool) pubCountByAuthor.set(r.author_id, (pubCountByAuthor.get(r.author_id) ?? 0) + 1);
  const authorPool = new Map<string, Profile>();
  for (const p of analysts) authorPool.set(p.id, p);
  for (const r of pool) if (r.author && !authorPool.has(r.author.id)) authorPool.set(r.author.id, r.author);
  for (const p of deskProfiles) authorPool.set(p.id, p);
  const creatorSamples = new Map([...authorPool.values()].map((p) => [p.id, creatorSample(p, pubCountByAuthor.get(p.id) ?? 0)]));
  const creatorMedian = medianRate([...creatorSamples.values()], now);
  const markerByAuthor = new Map<string, StageMarker>();
  for (const [id, s] of creatorSamples) markerByAuthor.set(id, visibleStageMarker(stageFor(s, "creator", creatorMedian, now)));

  const pendingClipIds = new Set(pendingClipMap.keys());
  const ctx: Ctx = { clipsByReport, pendingClipIds, sectorByTicker, cardIds, markerByReport, markerByAuthor };
  const items = new Map<string, TodayItem>();
  for (const r of candidates) {
    const it = toItem(r, ctx);
    if (it) items.set(r.id, it);
  }

  // The reader's own candidates: their analysts' and tickers' newest work,
  // which the platform-wide pool may not reach. Signed out, there are none.
  const own = new Map<string, TodayItem>();
  for (const r of [...candidates, ...deskReports, ...tickerReports]) {
    if (own.has(r.id)) continue;
    const it = items.get(r.id) ?? toItem(r, ctx);
    if (it) own.set(r.id, it);
  }
  const taste = historyReports.flatMap((r) => {
    const it = toItem(r, ctx);
    return it ? [it] : [];
  });
  const fit: Fit = {
    analysts: new Set(deskAuthorIds),
    tickers: viewer.watchlistTickers,
    sectors: viewer.sectorInterests,
    tasteAnalysts: new Set(taste.map((it) => it.author.id)),
    tasteTickers: new Set(taste.flatMap((it) => (it.ticker ? [it.ticker.toUpperCase()] : []))),
    tasteSectors: new Set(taste.flatMap((it) => [lower(it.sector), lower(it.themeTag)].filter((s): s is string => Boolean(s)))),
    seen: new Set(historyIds),
  };

  // Ranking by velocity, then recency. The lean towards video is not in the
  // score: it is the mix below.
  const ranked = candidates
    .map((r) => ({ r, score: trendingScore(pubSamples.get(r.id)!, now) }))
    .sort((a, b) => b.score - a.score || Date.parse(b.r.published_at ?? b.r.created_at) - Date.parse(a.r.published_at ?? a.r.created_at))
    .map((x) => x.r);

  // Paid and members-only work the reader has not joined shows its headline
  // only, and carries none of its words.
  const joined = new Set(subscribedIds);
  const lockFor = (it: TodayItem): TodayItem =>
    it.access !== "free" && !joined.has(it.author.id) && it.author.id !== userId
      ? { ...it, locked: true, excerpt: null, deck: null }
      : it;

  // The feed: what fits a signed-in reader first, then everything else by the
  // same ranking, mixed so video takes most of the places.
  const feedOwn = userId
    ? mixVideoFirst(fitted([...own.values()], fit).map(lockFor), watchable).slice(0, FITTED_POSTS)
    : [];
  const feedPool = new Map<string, TodayItem>(feedOwn.map((it) => [it.reportId, it]));
  for (const r of ranked) {
    const it = items.get(r.id);
    if (it && !feedPool.has(r.id)) feedPool.set(r.id, lockFor(it));
  }
  const feed = mixVideoFirst([...feedPool.values()], watchable).slice(0, FEED_POSTS);

  // The faces: everyone who posted in the last 24 hours, newest first. On a
  // quiet day the most recent posters, so the row is never a promise of
  // "today" that the data cannot keep. Signed in, only the analysts the reader
  // follows or pays and whoever posted on their tickers and sectors, unless
  // none of them has posted; signed out, no faces at all.
  const windowStart = cycle.start.getTime();
  const ownFaces = [...deskReports, ...tickerReports, ...pool].filter((r) => {
    const it = own.get(r.id);
    return it ? followsMatch(it, fit) > 0 : false;
  });
  const facePool = !userId ? [] : ownFaces.length > 0 ? [...new Map(ownFaces.map((r) => [r.id, r])).values()] : pool;
  const byRecency = [...facePool].sort(
    (a, b) => Date.parse(b.published_at ?? b.created_at) - Date.parse(a.published_at ?? a.created_at),
  );
  const postedToday = byRecency.some((r) => Date.parse(r.published_at ?? r.created_at) >= windowStart);
  const faces: TodayFace[] = [];
  const seenFace = new Set<string>();
  for (const r of byRecency) {
    const at = r.published_at ?? r.created_at;
    if (postedToday && Date.parse(at) < windowStart) break;
    if (!r.author || seenFace.has(r.author_id)) continue;
    seenFace.add(r.author_id);
    const it = own.get(r.id) ?? items.get(r.id);
    const beat = r.author.profile_config?.specialty?.trim() || it?.sector || it?.themeTag || null;
    faces.push({ ...toAnalyst(r.author), specialty: beat, lastPublishedAt: at });
    if (faces.length >= 16) break;
  }

  // Analysts worth following: whoever is gaining fast, then the most
  // followed, leaving out anyone the reader already follows or pays and the
  // reader themselves.
  const known = new Set(deskAuthorIds);
  const authorTrend = new Map<string, number>();
  for (const r of pool) {
    const s = trendingScore(pubSamples.get(r.id)!, now);
    if (s > 0) authorTrend.set(r.author_id, (authorTrend.get(r.author_id) ?? 0) + s);
  }
  const creatorIds = [
    ...[...authorTrend.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id),
    ...analysts.map((p) => p.id),
  ];
  const creators: TodayCreatorRow[] = [];
  for (const id of new Set(creatorIds)) {
    const p = authorPool.get(id);
    if (!p || known.has(id) || id === userId) continue;
    creators.push(creatorRow(p, markerByAuthor.get(id) ?? null, false));
    if (creators.length >= 6) break;
  }

  // Sectors with something new: what each sector got in the last 24 hours,
  // busiest first, with the faces of who wrote it.
  const sectorMap = new Map<string, { fresh: number; faces: Map<string, TodayAnalyst> }>();
  for (const r of pool) {
    if (Date.parse(r.published_at ?? r.created_at) < windowStart) continue;
    const it = items.get(r.id);
    const name = it?.sector ?? null;
    if (!it || !name) continue;
    const entry = sectorMap.get(name) ?? { fresh: 0, faces: new Map() };
    entry.fresh += 1;
    if (!entry.faces.has(it.author.id)) entry.faces.set(it.author.id, it.author);
    sectorMap.set(name, entry);
  }
  const sectors: TodaySectorTile[] = [...sectorMap.entries()]
    .sort((a, b) => b[1].fresh - a[1].fresh || a[0].localeCompare(b[0]))
    .slice(0, 6)
    .map(([name, e]) => ({ name, fresh: e.fresh, faces: [...e.faces.values()].slice(0, 3) }));

  // Clips picking up fast: the trending ones first, then the strongest by the
  // feed's ranking. Ready posters only.
  const clipRanked = ranked
    .map((r) => items.get(r.id))
    .filter((it): it is TodayItem => Boolean(it && it.thumb && !it.thumb.processing))
    .map(lockFor);
  const trending = [
    ...clipRanked.filter((it) => it.stageMarker === "TRENDING"),
    ...clipRanked.filter((it) => it.stageMarker !== "TRENDING"),
  ].slice(0, 4);

  const quotes = await quotesPromise;
  const moves: Record<string, number> = {};
  for (const it of feed) {
    const sym = it.ticker?.toUpperCase();
    const pct = sym ? quotes.get(sym)?.changePercent : null;
    if (sym && typeof pct === "number" && Number.isFinite(pct)) moves[sym] = pct;
  }
  const tickerTags = await marketTagsFor(
    feed.map((it) => it.ticker).filter((t): t is string => Boolean(t)),
    now,
    quotes,
  );
  const companyBySymbol = new Map(poolTickerRows.map((row) => [row.symbol.toUpperCase(), companyName(row.name)] as const));
  const tickerRow = (symbol: string): TodayTickerRow => ({
    symbol,
    company: companyBySymbol.get(symbol) ?? null,
    price: quotes.get(symbol)?.price ?? null,
    changePercent: quotes.get(symbol)?.changePercent ?? null,
    publications: coverage[symbol] ?? tickerPubs.get(symbol) ?? 0,
  });

  return {
    dateISO,
    publishedToday,
    personalized: Boolean(userId),
    signedIn: Boolean(userId),
    faces: { today: postedToday, people: faces },
    feed,
    moves,
    tickerTags,
    blocks: {
      creators,
      sectors,
      trending,
      tickers: popularSyms.slice(0, 6).map(tickerRow),
    },
  };
}
