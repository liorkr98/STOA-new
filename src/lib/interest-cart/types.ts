/**
 * The Interest Cart: a reader's weekly record of which tickers held their
 * attention. A tap is bull or bear, one tap is one count, and the two sides
 * are counted and shown separately. There is never a net figure.
 */

export type CartDirection = "bull" | "bear";

/** Where a tap was made: on the Stoa site, or beside a YouTube video through the extension. */
export type CartSource = "site" | "extension";

/** One tap, as stored. Mirrors the planned `interest_taps` row. */
export type CartTap = {
  /** Made on the device, so a replayed tap can be recognised and not counted twice. */
  id: string;
  userId: string;
  ticker: string;
  direction: CartDirection;
  source: CartSource;
  /** Extension taps only: the video the ticker was spotted in. */
  videoId: string | null;
  videoChannel: string | null;
  /** Extension taps only: seconds into the video when the reader tapped. */
  videoSeconds: number | null;
  /** Extension taps only: the video's title as the page showed it at the tap. Absent on older taps. */
  videoTitle?: string | null;
  /** Site taps only: the Stoa page the tap was made on ("/markets/NVDA"). Absent on older taps. */
  sourcePath?: string | null;
  /**
   * Site taps made on a publication (a Feed video, a report, a Today story):
   * which one, with its headline and analyst as they read at the tap, so the
   * record still makes sense if the publication is later renamed or archived.
   * Absent on taps made beside a ticker alone (a Markets row) and on older taps.
   */
  publicationId?: string | null;
  publicationTitle?: string | null;
  publicationAnalyst?: string | null;
  /** Seconds into its video when the tap was made, if it was playing then. Opens the video there. */
  publicationSeconds?: number | null;
  /** UTC. Weeks are worked out from it when read, in local time. */
  createdAt: string;
  /**
   * Soft delete. A removed tap is kept, never deleted: it stops counting in
   * the reader's cart and in any all-readers total, but the fact that it was
   * made survives, and Undo can bring it back. Absent on taps stored before
   * removal existed, which reads as not removed.
   */
  removedAt?: string | null;
  /** Taps removed together (a whole ticker's week) share one id, so Undo restores exactly them. */
  removalId?: string | null;
  /** "undo": the tap's own Undo. "remove": the reader took the ticker out of the week. */
  removedReason?: CartRemovalReason | null;
};

export type CartRemovalReason = "undo" | "remove";

/** One soft removal: its id groups the taps it touched. */
export type CartRemoval = { id: string; at: Date; reason: CartRemovalReason };

/** What a caller may add to a tap beyond the four required fields. */
export type CartTapContext = {
  /** A tap id chosen in advance (a held tap replays under its own id). */
  id?: string;
  videoId?: string | null;
  videoChannel?: string | null;
  videoSeconds?: number | null;
  videoTitle?: string | null;
  /** Site taps: the page the tap was made on. */
  sourcePath?: string | null;
  /** Site taps: the publication the tap was made on, if any. */
  publication?: CartTapPublication | null;
  /** Only for tests and replays: when the tap happened. */
  at?: Date;
};

/** One ticker in one week. */
export type CartRow = {
  ticker: string;
  bull: number;
  bear: number;
  total: number;
};

export type CartWeek = {
  /** YYYY-MM-DD, the local day the week starts on. */
  weekStart: string;
  /** Sorted by total taps, most first. */
  rows: CartRow[];
  tickers: number;
  taps: number;
};

/** The publication a tap was made on: what "Where you saw it" names and links to. */
export type CartTapPublication = {
  id: string;
  title: string;
  analyst: string | null;
  /** Seconds into its video at the tap, when it was playing. */
  seconds?: number | null;
};
