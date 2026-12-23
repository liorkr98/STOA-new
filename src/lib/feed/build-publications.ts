import "server-only";
import { readStoredVideoEdit, sealStoredEdit } from "@/lib/compose/overlays";
import { bunnyEmbedUrl } from "@/lib/video/bunny";
import { listTickerRows } from "@/lib/db/tickers";
import { storyDek, storyHeadline } from "@/lib/dispatch/ranking";
import { medianRate, publicationAttention, stageFor, visibleStageMarker, type AttentionSample } from "@/lib/lifecycle/stages";
import { themeLabel } from "@/lib/tags/taxonomy";
import { listCardsForReports } from "@/lib/db/publication-cards";
import { followedAnalystIds, likedReportIds, savedReportIds } from "@/lib/db/social";
import type { VideoClip, VideoClipCard } from "@/lib/db/video-clips";
import type { Report } from "@/lib/types";
import type { FeedCard, FeedPublication } from "@/lib/feed/types";
import { publicTypeLabel } from "@/lib/compose/modes";
import { resolveClipPlayback } from "@/lib/demo/clips";
import { isPlayableVideoUrl } from "@/lib/video/direct";
import { stanceChips } from "@/lib/db/publication-row";
import { marketTagsFor } from "@/lib/today/market-tags";

/**
 * Server-side mapper from published video clips (with their joined report,
 * author and prediction) to the Feed player's publication shape. The Bunny
 * embed URL is built here so no provider/env code reaches the browser.
 *
 * Evidence cards come from `publication_cards` when the creator has built a
 * stack; otherwise the stack is the deck as a case card plus the unlock card.
 * Locked cards are filtered by RLS and stripped of their payload server-side, so
 * gated prose and numbers never reach the browser.
 */

function typeLabel(t: Report["type"]): FeedPublication["typeLabel"] {
  return publicTypeLabel(t);
}

/** Same-origin caption URL, so the video never needs a CORS request. */
function captionProxyUrl(vttUrl: string): string {
  return `/api/captions?src=${encodeURIComponent(vttUrl)}`;
}

export function contentBadgeFor(report: Report, hasVideo: boolean): string {
  const parts: string[] = [];
  if (hasVideo) parts.push("VIDEO");
  if (report.type === "research" || (report.body?.length ?? 0) > 600) parts.push("THESIS");
  return parts.length ? parts.join(" · ") : "NOTE";
}

/**
 * The card the stack ends on, decided by what the publication actually is.
 * A free piece has nothing gated, so it ends on an invitation into the full
 * report: no lock, no price. A paid or members-only piece ends on the unlock
 * card, priced from the report's current terms. Both carry the report's
 * address, so the button at the end of the stack always goes somewhere.
 */
function closingCard(report: Report): FeedCard {
  const href = `/report/${report.id}`;
  if (report.access === "paid" || report.access === "subscribers") {
    return {
      kind: "unlock",
      id: `${report.id}-unlock`,
      locked: false,
      access: report.access,
      price: report.access === "paid" && report.price != null ? `$${report.price}` : null,
      href,
    };
  }
  return { kind: "read", id: `${report.id}-read`, locked: false, href };
}

/**
 * The stack for a publication with no stored cards: the deck as its case card
 * plus the read/unlock card. Kept as the fallback so publications written before
 * the Card Engine still render a coherent stack.
 */
function defaultCards(report: Report): FeedCard[] {
  const cards: FeedCard[] = [];
  const deck = report.summary?.trim();
  if (deck) cards.push({ kind: "thesis", id: `${report.id}-case`, locked: false, title: storyHeadline(report), body: deck });
  cards.push(closingCard(report));
  return cards;
}

/**
 * Stored cards win when present. The closing card is decided here rather than
 * stored, so a free piece never ends on a lock and a priced one always shows
 * the report's current terms.
 */
function cardsFor(report: Report, stored: FeedCard[] | undefined, ticker: string | null): FeedCard[] {
  const base =
    !stored || stored.length === 0
      ? defaultCards(report)
      : [...stored.filter((c) => c.kind !== "unlock" && c.kind !== "read"), closingCard(report)];
  if (!ticker || base.some((c) => c.kind === "figure")) return base;
  const tape: FeedCard = {
    kind: "figure",
    id: `${report.id}-tape`,
    locked: false,
    caption: `${ticker} · last 30 sessions`,
    imageUrl: null,
    source: "auto",
  };
  const insertAt = Math.min(1, Math.max(0, base.length - 1));
  return [...base.slice(0, insertAt), tape, ...base.slice(insertAt)];
}

export async function clipsToPublications(
  clips: VideoClipCard[],
  knownSectors?: ReadonlyMap<string, string | null>,
  now = Date.now(),
  sessionless = false,
): Promise<FeedPublication[]> {
  return buildPublications(
    clips.filter((c) => c.report && c.report.author).map((c) => ({ report: c.report!, clip: c })),
    now,
    knownSectors,
    sessionless,
  );
}

/**
 * Publications whatever their form: a report with a ready clip plays in the
 * player, a written one carries no clip and the player shows it as a page to
 * read. Today's faces use this, since a face may have posted only prose.
 */
export async function reportsToPublications(
  reports: Report[],
  clipsByReport: Map<string, VideoClip>,
  now = Date.now(),
): Promise<FeedPublication[]> {
  return buildPublications(
    reports.filter((r) => r.author).map((r) => ({ report: r, clip: clipsByReport.get(r.id) ?? null })),
    now,
  );
}

async function buildPublications(
  usable: { report: Report; clip: VideoClip | null }[],
  now: number,
  knownSectors?: ReadonlyMap<string, string | null>,
  sessionless = false,
): Promise<FeedPublication[]> {
  const symbols = [
    ...new Set(usable.map((c) => c.report.ticker?.toUpperCase()).filter((s): s is string => Boolean(s))),
  ];
  const sectorByTicker = new Map<string, string | null>(knownSectors);
  const missing = symbols.filter((s) => !sectorByTicker.has(s));
  for (const row of missing.length ? await listTickerRows(missing) : []) sectorByTicker.set(row.symbol.toUpperCase(), row.sector);

  // One query for every publication's stack. RLS drops locked cards the reader
  // is not entitled to, and the mapper strips any locked payload that remains.
  const [cardsByReport, marketTags] = await Promise.all([
    listCardsForReports(usable.map((c) => c.report.id), { sessionless }),
    marketTagsFor(symbols, now).catch(() => ({}) as Record<string, string>),
  ]);

  const samples = new Map<string, AttentionSample>();
  for (const { report: r } of usable) {
    samples.set(r.id, {
      since: r.published_at ?? r.created_at,
      total: publicationAttention({ views: r.views ?? 0, likes: r.likes ?? 0, comments: r.comment_count ?? 0 }),
    });
  }
  const median = medianRate([...samples.values()], now);

  const tagged = usable.map(({ report: r, clip: c }, index): FeedPublication => {
    if (!c) return writtenPublication(r, cardsByReport.get(r.id), sectorByTicker, samples, median, now);
    const media = resolveClipPlayback({
      playbackUrl: c.playback_url,
      thumbnailUrl: c.thumbnail_url,
      index,
    });
    const native = isPlayableVideoUrl(media.src);
    /**
     * The embed is always built when a Bunny video exists, even when we intend
     * to play the stream ourselves. If the CDN refuses the manifest (token auth
     * or referer rules on the pull zone) the player degrades to Bunny's own
     * iframe, which authenticates itself, rather than to a black rectangle.
     */
    let embedUrl: string | null = null;
    try {
      embedUrl = bunnyEmbedUrl(c.bunny_video_guid, { autoplay: true, muted: true, chrome: false });
    } catch {
      embedUrl = native ? null : c.playback_url || null;
    }
    const chips = stanceChips(r);
    const preview = r.feed_preview_seconds ?? null;
    const videoEdit = sealStoredEdit(readStoredVideoEdit(r.video_edit));
    // The length a reader gets: the kept region when the clip was trimmed,
    // shortened further by a preview cap.
    const kept =
      videoEdit && videoEdit.trimEnd > videoEdit.trimStart && videoEdit.trimEnd < c.duration_seconds
        ? videoEdit.trimEnd - videoEdit.trimStart
        : videoEdit && videoEdit.trimStart > 0
          ? c.duration_seconds - videoEdit.trimStart
          : c.duration_seconds;
    const duration = preview && preview > 0 ? Math.min(kept, preview) : kept;
    const sym = chips.ticker;
    const sector = sym ? sectorByTicker.get(sym) ?? null : null;
    return {
      id: r.id,
      clipId: c.id,
      embedUrl,
      playbackUrl: native ? media.src : null,
      thumbnailUrl: media.poster,
      // Only for the direct-file path: the Bunny embed carries its own captions.
      // Proxied so the track is same-origin; see app/api/captions/route.ts.
      captionUrl: native && c.caption_vtt_url ? captionProxyUrl(c.caption_vtt_url) : null,
      durationSeconds: duration,
      videoEdit,
      feedPreviewSeconds: preview,
      headline: storyHeadline(r),
      deck: storyDek(r),
      typeLabel: typeLabel(r.type),
      ticker: chips.ticker,
      direction: chips.direction,
      // Tickerless items anchor on the publication's own theme tag.
      themeTag: chips.ticker ? null : themeLabel(r, sector),
      sector,
      contentBadge: contentBadgeFor(r, true),
      stageMarker: visibleStageMarker(stageFor(samples.get(r.id)!, "publication", median, now)),
      analyst: analystOf(r),
      access: r.access === "paid" ? "paid" : r.access === "subscribers" ? "subscribers" : "free",
      price: r.price,
      // The price tape rides with a declared stance.
      cards: cardsFor(r, cardsByReport.get(r.id), chips.direction ? sym : null),
      comments: [],
      publishedAt: r.published_at ?? r.created_at,
    };
  });
  return tagged.map((p) => {
    const tag = p.ticker ? marketTags[p.ticker.toUpperCase()] : undefined;
    return tag ? { ...p, marketTag: tag } : p;
  });
}

/** A publication with no clip: the player draws it as a page to read, not a stage. */
function writtenPublication(
  r: Report,
  stored: FeedCard[] | undefined,
  sectorByTicker: Map<string, string | null>,
  samples: Map<string, AttentionSample>,
  median: number,
  now: number,
): FeedPublication {
  const chips = stanceChips(r);
  const sector = chips.ticker ? sectorByTicker.get(chips.ticker) ?? null : null;
  return {
    id: r.id,
    clipId: null,
    embedUrl: null,
    playbackUrl: null,
    thumbnailUrl: null,
    captionUrl: null,
    durationSeconds: 0,
    videoEdit: null,
    feedPreviewSeconds: null,
    headline: storyHeadline(r),
    deck: storyDek(r),
    typeLabel: typeLabel(r.type),
    ticker: chips.ticker,
    direction: chips.direction,
    themeTag: chips.ticker ? null : themeLabel(r, sector),
    sector,
    contentBadge: contentBadgeFor(r, false),
    stageMarker: visibleStageMarker(stageFor(samples.get(r.id)!, "publication", median, now)),
    analyst: analystOf(r),
    access: r.access === "paid" ? "paid" : r.access === "subscribers" ? "subscribers" : "free",
    price: r.price,
    cards: cardsFor(r, stored, chips.direction ? chips.ticker : null),
    comments: [],
    publishedAt: r.published_at ?? r.created_at,
  };
}

function analystOf(r: Report): FeedPublication["analyst"] {
  const a = r.author!;
  return {
    id: a.id,
    handle: a.handle,
    displayName: a.display_name,
    avatarUrl: a.avatar_url,
    followers: typeof a.followers_count === "number" ? a.followers_count : undefined,
  };
}

function closingCardForPub(pub: FeedPublication): FeedCard {
  const href = `/report/${pub.id}`;
  if (pub.access === "paid" || pub.access === "subscribers") {
    return {
      kind: "unlock",
      id: `${pub.id}-unlock`,
      locked: false,
      access: pub.access,
      price: pub.access === "paid" && pub.price != null ? `$${pub.price}` : null,
      href,
    };
  }
  return { kind: "read", id: `${pub.id}-read`, locked: false, href };
}

function cardsForPub(pub: FeedPublication, stored: FeedCard[] | undefined): FeedCard[] {
  const base =
    !stored || stored.length === 0
      ? pub.cards
      : [...stored.filter((c) => c.kind !== "unlock" && c.kind !== "read"), closingCardForPub(pub)];
  const ticker = pub.direction ? pub.ticker : null;
  if (!ticker || base.some((c) => c.kind === "figure")) return base;
  const tape: FeedCard = {
    kind: "figure",
    id: `${pub.id}-tape`,
    locked: false,
    caption: `${ticker} · last 30 sessions`,
    imageUrl: null,
    source: "auto",
  };
  const insertAt = Math.min(1, Math.max(0, base.length - 1));
  return [...base.slice(0, insertAt), tape, ...base.slice(insertAt)];
}

/**
 * Paint session-visible card shells onto a sessionless Feed stack. Locked
 * payloads stay stripped here; the publication page is where an entitled
 * reader opens them.
 */
export async function attachSessionCards(pubs: FeedPublication[]): Promise<FeedPublication[]> {
  if (pubs.length === 0) return pubs;
  const stored = await listCardsForReports(pubs.map((p) => p.id));
  return pubs.map((pub) => {
    const cards = stored.get(pub.id);
    if (!cards?.length) return pub;
    return { ...pub, cards: cardsForPub(pub, cards) };
  });
}

/** Session cards, likes, saves and follows, loaded together for a signed-in reader. */
export async function paintSignedInPublications(
  pubs: FeedPublication[],
  userId: string | null,
  knownFollowing?: readonly string[],
): Promise<FeedPublication[]> {
  if (!userId || pubs.length === 0) return pubs;
  const [withCards, withSocial] = await Promise.all([
    attachSessionCards(pubs),
    attachViewerSocial(pubs, userId, knownFollowing),
  ]);
  return withSocial.map((pub, i) => ({ ...pub, cards: withCards[i]?.cards ?? pub.cards }));
}

/** Stamp the signed-in reader's like, save and follow onto Feed items. */
export async function attachViewerSocial(
  pubs: FeedPublication[],
  userId: string | null,
  knownFollowing?: readonly string[],
): Promise<FeedPublication[]> {
  if (!userId || pubs.length === 0) return pubs;
  const reportIds = pubs.map((p) => p.id);
  const [liked, saved, following] = await Promise.all([
    likedReportIds(userId, reportIds),
    savedReportIds(userId, reportIds),
    knownFollowing ? Promise.resolve(knownFollowing) : followedAnalystIds(userId),
  ]);
  const followingSet = new Set(following);
  return pubs.map((p) => ({
    ...p,
    likedByMe: liked.has(p.id),
    savedByMe: saved.has(p.id),
    followingAnalyst: followingSet.has(p.analyst.id),
  }));
}

