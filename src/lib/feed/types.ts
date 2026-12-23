import type { Direction } from "@/lib/types";
import type { StageMarker } from "@/lib/today/types";
import type { StoredVideoEdit } from "@/lib/compose/overlays";

/**
 * The Feed player's publication shape: one video, optionally enriched with a
 * stance, an evidence-card stack and a thesis. Built server-side from reports,
 * video clips (or from fixtures under /dev), never from
 * anything that would put Bunny/env code in the browser.
 */

export type ProvenanceInk = "plain" | "creator_est" | "auto";

/** Every card carries provenance: the creator's view, their own number, or an imported fact. */
export interface InkValue {
  text: string;
  ink: ProvenanceInk;
}

export type FeedCard =
  | { kind: "thesis"; id: string; locked: boolean; title: string; body: string }
  | { kind: "edge"; id: string; locked: boolean; street: InkValue[]; mine: InkValue[] }
  | { kind: "path_to_target"; id: string; locked: boolean; steps: { label: string; value: InkValue }[]; result: InkValue }
  | { kind: "kill_switch"; id: string; locked: boolean; conditions: InkValue[] }
  | { kind: "catalyst_timeline"; id: string; locked: boolean; events: { dateISO: string; label: string; past: boolean }[] }
  | { kind: "checklist"; id: string; locked: boolean; rows: { label: string; status: "done" | "pending" | "failed"; ink: ProvenanceInk }[] }
  | { kind: "figure"; id: string; locked: boolean; caption: string; imageUrl: string | null; source: "creator" | "auto" }
  | { kind: "chart"; id: string; locked: boolean; ticker: string; caption: string; compareTicker?: string; engine?: "yahoo" | "tradingview" }
  | { kind: "steelman"; id: string; locked: boolean; objection: string; answer: string }
  /** The closing card of a gated publication: what is behind the paywall and where to buy it. */
  | { kind: "unlock"; id: string; locked: false; price: string | null; access: "paid" | "subscribers"; href: string }
  /** The closing card of a free publication: nothing is gated, so it simply opens the full piece. */
  | { kind: "read"; id: string; locked: false; href: string };

export interface FeedComment {
  id: string;
  parentId: string | null;
  author: { handle: string; displayName: string; avatarUrl: string | null; isAuthor: boolean };
  createdAt: string;
  text: string;
  likes: number;
  /** True when this reader has liked the comment. */
  liked?: boolean;
  /** Set when a reply to a reply was flattened one level up. */
  replyingTo?: string | null;
  /** The reader wrote this comment, so they may delete it. */
  mine?: boolean;
  /** The reader has liked this comment. */
  likedByMe?: boolean;
}

export interface FeedPublication {
  id: string;
  clipId: string | null;
  /** Bunny embed URL when a real clip exists; null renders the poster stage. */
  embedUrl: string | null;
  /** Direct mp4/webm when the clip is a file the browser can play. */
  playbackUrl: string | null;
  thumbnailUrl: string | null;
  /** WebVTT captions. The Feed plays muted, so this is how most readers follow it. */
  captionUrl: string | null;
  durationSeconds: number;
  /** The stored Compose edit; the player draws its overlays over the clip. */
  videoEdit: StoredVideoEdit | null;
  headline: string;
  deck: string | null;
  typeLabel: "VIDEO" | "BRIEF" | "THESIS";
  /** When set, the Feed loops only this many seconds of the clip. */
  feedPreviewSeconds: number | null;
  ticker: string | null;
  direction: Direction | null;
  themeTag: string | null;
  sector: string | null;
  contentBadge: string;
  stageMarker: StageMarker;
  /** A market tag about the stock, shown with New and Trending (`lib/today/context-tags.ts`). */
  marketTag?: string | null;
  /** `followers` is the public count the profile shows; absent when the query did not carry it. */
  analyst: { id: string; handle: string; displayName: string; avatarUrl: string | null; followers?: number };
  access: "free" | "paid" | "subscribers";
  price: number | null;
  cards: FeedCard[];
  comments: FeedComment[];
  publishedAt: string;
  /** Logged with the impression; not rendered. */
  rankReasons?: string[];
  /** The signed-in reader has liked this publication. */
  likedByMe?: boolean;
  /** The signed-in reader has saved this publication. */
  savedByMe?: boolean;
  /** The signed-in reader follows this analyst. */
  followingAnalyst?: boolean;
  /**
   * A clip exists but this reader may not stream it (signed out: watching is
   * what an account is for). The player shows the poster and a way in.
   */
  watchGated?: boolean;
}
