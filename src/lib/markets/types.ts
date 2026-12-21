import type { ContentType, Direction } from "@/lib/types";

/** A ticker as it appears in any Explore list. */
export interface MarketRow {
  symbol: string;
  company: string;
  price: number | null;
  /** DAY-CHANGE-PENDING: null until the batch quote path carries prev close. */
  changePercent: number | null;
  marketCap: number | null;
}

export interface ThemeCard {
  slug: string;
  name: string;
  deck: string;
  constituents: MarketRow[];
  publicationsThisWeek: number;
  /** Momentum: this week against last. Coverage volume only, never stance. */
  publicationsLastWeek: number;
}

export interface CoveredRow extends MarketRow {
  newPublications: number;
  analystCount: number;
  /** Coverage volume, not a blended stance: live publications on this name that are long or short. */
  stancePublications: number;
}

export interface NewlyCoveredRow extends MarketRow {
  analyst: {
    handle: string;
    displayName: string;
    avatarUrl: string | null;
  };
  direction: Direction;
  coveredAt: string;
  reportId: string;
}

/** One of a sector's biggest companies, for the strip on its card. */
export interface SectorLeader {
  symbol: string;
  company: string;
  marketCap: number | null;
  changePercent: number | null;
  /** Live Stoa publications on this name. */
  publications: number;
}

export interface SectorTile {
  name: string;
  publications: number;
  /** Its biggest companies by market value, largest first (up to five). */
  leaders: SectorLeader[];
  /**
   * Day change of those leaders, weighted by market value. A read on the
   * sector's biggest names, not a sector index; null when none has a change.
   */
  changePercent: number | null;
}

export interface TapeQuote {
  label: string;
  symbol: string;
  /** Where a click lands: an instrument page, or null when the symbol has none. */
  href: string | null;
  value: number | null;
  changePercent: number | null;
}

export interface EtfBandRow {
  symbol: string;
  name: string;
  publications: number;
  /** Live day change from the batch quote path; null if the provider had none. */
  changePercent: number | null;
}

/** One Stoa publication on a name, for "covered before the move". Never a grade. */
export interface CoverNote {
  reportId: string;
  handle: string;
  name: string;
  avatarUrl: string | null;
  stance: Direction | null;
  type: ContentType;
  publishedAt: string;
}

/** A name that can show up among the biggest winners and losers. */
export interface MoverRow {
  symbol: string;
  company: string;
  price: number | null;
  changePercent: number | null;
  /** Its Stoa publications over the past year and a bit, newest first. */
  covers: CoverNote[];
}

/** A recent Stoa video on a name the page lists, for "Watch on these names". */
export interface MarketVideo {
  reportId: string;
  ticker: string;
  headline: string;
  thumbnailUrl: string | null;
  durationSeconds: number;
  analyst: { id: string; displayName: string };
  publishedAt: string;
}

export interface ExplorePayload {
  tape: TapeQuote[];
  themes: ThemeCard[];
  covered: CoveredRow[];
  newlyCovered: NewlyCoveredRow[];
  sectors: SectorTile[];
  uncovered: MarketRow[];
  etfs: EtfBandRow[];
  movers: MoverRow[];
  videos: MarketVideo[];
}
