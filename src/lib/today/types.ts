import type { AccessType, ContentType, Direction } from "@/lib/types";

/** Byline identity, shared by every band. */
export interface TodayAnalyst {
  /**
   * The analyst's profile id. Carried for the generated placeholder thumbnail,
   * which derives a stable colour from it -- an id survives a rename, a handle
   * does not.
   */
  id: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  /** The analyst's own one-word beat ("Semiconductors"), when they set one. */
  specialty?: string | null;
}

/** A video's real thumbnail and duration, from `video_clips`. */
export interface TodayThumb {
  thumbnailUrl: string | null;
  durationSeconds: number;
  /** The clip exists but is still being prepared: the frame shows that, not a poster. */
  processing?: boolean;
}

/** One headline row: the unit every reading-list band is built from. */
export interface TodayItem {
  reportId: string;
  type: ContentType;
  ticker: string | null;
  direction: Direction | null;
  contentBadge: string[];
  /** A Call's timeframe in words ("3 months"); absent on every other post. */
  callTimeframe?: string | null;
  headline: string;
  deck: string | null;
  author: TodayAnalyst;
  publishedAt: string | null;
  access: AccessType;
  price: number | null;
  saved: boolean;
  thumb: TodayThumb | null;
  /**
   * Theme or sector chip for a publication carrying no ticker. Only surfaces
   * that know the theme can set it: on a sector page the sector itself is the
   * tag. Elsewhere it stays null, since the content model has no per-report
   * theme field to read.
   */
  themeTag?: string | null;
  /** NEW or TRENDING when the lifecycle model says so; nothing else is ever shown. */
  stageMarker?: StageMarker;
  /** The ticker's sector from the instrument table, for kickers. */
  sector?: string | null;
  /**
   * The opening of a free thesis, plain text, for a thesis card and the words
   * beside a clip. Never set on paid or members-only work.
   */
  excerpt?: string | null;
  /** Minutes to read a thesis, when it has a body. */
  readMinutes?: number | null;
  /** Paid or members-only work this reader has not joined: shown as its headline only. */
  locked?: boolean;
}

/* ------------------------------------------------------------------ *
 * The Today front page (the /home rebuild)
 * ------------------------------------------------------------------ */

export type StageMarker = "NEW" | "TRENDING" | null;

/** An analyst in the "worth following" block: face, name and beat, never a number. */
export interface TodayCreatorRow {
  /** profiles.id, needed to follow from the row. */
  id: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
  /** Their beat: the specialty they set, else nothing. */
  beat: string | null;
  marker: StageMarker;
  /**
   * The reader already follows or is a member of this analyst (or is this
   * analyst). A followed row shows no control; the absence is the signal.
   */
  followed: boolean;
}

/** A name in the "everyone is covering" block: ticker, company, price and day move. */
export interface TodayTickerRow {
  symbol: string;
  company: string | null;
  price: number | null;
  /** Null when the provider did not carry it; the slot stays reserved. */
  changePercent: number | null;
  publications: number;
}

/** A sector in the "something new" block: how many pieces it got today and who wrote them. */
export interface TodaySectorTile {
  name: string;
  fresh: number;
  faces: TodayAnalyst[];
}

/**
 * The suggestion blocks folded into the feed. Each list is already cut to its
 * block; a block with fewer than four tiles is not drawn.
 */
export interface TodayBlocks {
  /** Analysts the reader does not follow yet, trending first. */
  creators: TodayCreatorRow[];
  /** Sectors with something published in the last 24 hours, busiest first. */
  sectors: TodaySectorTile[];
  /** Clips picking up fast: trending first, ready posters only. */
  trending: TodayItem[];
  /** The names with the most coverage on Stoa. */
  tickers: TodayTickerRow[];
}

/** A face in the row of people posting: who, their beat, and when they last posted. */
export interface TodayFace extends TodayAnalyst {
  /** Their newest publication in the window, for the ring: newer than the last piece the reader watched them through to. */
  lastPublishedAt: string;
}

/**
 * The front page: the posts for the masonry under the Stoa ETF, the faces of
 * the people posting and the suggestion blocks that sit between the posts.
 * Every list is already cut to its slot and may be empty.
 */
export interface TodayPagePayload {
  /** The New York calendar day the page is for. */
  dateISO: string;
  /** Publications in the last 24 hours. */
  publishedToday: number;
  personalized: boolean;
  signedIn: boolean;
  /**
   * Analysts who posted in the last 24 hours, newest first. On a quiet day,
   * when nobody has, the most recent posters instead, and `today` is false so
   * the heading does not claim today. Signed in, narrowed to the analysts,
   * tickers and sectors the reader follows when any of them has posted.
   * Empty for a signed-out reader: the block is part of the personal page.
   */
  faces: { today: boolean; people: TodayFace[] };
  /**
   * The feed: every publication Today has, best first. Signed in, what fits
   * the reader leads; the rest follows by velocity. Watchable posts take two
   * places for every written one (`lib/today/video-mix.ts`).
   */
  feed: TodayItem[];
  /** Today's move in percent for every ticker in the feed that has a quote. */
  moves: Record<string, number>;
  /** One market-context tag per ticker (`lib/today/context-tags.ts`): earnings soon, a big move, near a 1-year high or low, in the Stoa ETF. */
  tickerTags?: Record<string, string>;
  blocks: TodayBlocks;
}
