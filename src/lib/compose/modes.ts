/**
 * The three publication types, and how they map onto what the database
 * stores. See docs/COMPOSE.md.
 *
 * A type is a job, not a file format: reach strangers, stay present, or
 * prove depth. Each type stores as one value of the database's
 * `content_type` enum. The enum's fourth value, `call`, belonged to the
 * retired Verdict type; migration 0067 relabels those rows, and until it is
 * applied they read as a thesis.
 */

import type { ContentType } from "@/lib/types";

export type PublicationType = "video" | "brief" | "thesis" | "call";

export interface PublicationTypeDef {
  key: PublicationType;
  label: string;
  /** The one line under the name on the picker: how long it can be. */
  limit: string;
}

/**
 * Every type can be free or premium, and none is limited to an audience by
 * its type: reach comes from Boost and from the Feed (Bar, 2026-12-21). So
 * the picker names each type and its size, and says nothing about who sees it.
 */
export const PUBLICATION_TYPES: PublicationTypeDef[] = [
  { key: "video", label: "Video", limit: "Up to 90 seconds" },
  { key: "brief", label: "Brief", limit: "Up to 300 characters" },
  { key: "thesis", label: "Thesis", limit: "A full report" },
  { key: "call", label: "Call", limit: "Stock, direction, timeframe" },
];

/** The types the picker offers: Call only once the database can keep one (migration 0075). */
export function publicationTypesFor(callsReady: boolean): PublicationTypeDef[] {
  return callsReady ? PUBLICATION_TYPES : PUBLICATION_TYPES.filter((t) => t.key !== "call");
}

export function publicationTypeDef(key: PublicationType): PublicationTypeDef {
  return PUBLICATION_TYPES.find((t) => t.key === key) ?? PUBLICATION_TYPES[0]!;
}

export function isPublicationType(raw: string | null | undefined): raw is PublicationType {
  return raw === "video" || raw === "brief" || raw === "thesis" || raw === "call";
}

/** What the database stores for each type. */
export function contentTypeFor(type: PublicationType): ContentType {
  switch (type) {
    case "video":
      return "video";
    case "brief":
    case "call":
      return "short_post";
    case "thesis":
      return "research";
  }
}

/**
 * The type a stored row was made as. Older rows with no clip read as a
 * thesis, and so does a retired verdict (`call`) until 0067 relabels it.
 */
export function publicationTypeFrom(
  type: ContentType | null | undefined,
  /** A short post with a timeframe is a Call. */
  callTimeframe?: string | null,
): PublicationType {
  switch (type) {
    case "short_post":
      return callTimeframe ? "call" : "brief";
    case "video":
      return "video";
    default:
      return "thesis";
  }
}

/** Clips longer than this send a Feed preview. The full clip is on Explore and profile. */
export const FEED_PREVIEW_LONG_SECONDS = 45;

export function clipPlayableSeconds(trimStart: number, trimEnd: number, durationSeconds: number): number {
  const start = Math.max(0, trimStart);
  const end = Math.min(durationSeconds, trimEnd);
  return Math.max(0, end - start);
}

/** Null means play the full clip in the Feed. */
export function feedPreviewSecondsForClip(clipSeconds: number): number | null {
  if (clipSeconds > FEED_PREVIEW_LONG_SECONDS) return FEED_PREVIEW_LONG_SECONDS;
  return null;
}

/** Hard cap on a Brief. */
export const BRIEF_MAX_CHARS = 300;

export type PublicTypeLabel = "VIDEO" | "BRIEF" | "THESIS";

/** The type as it is printed on a publication, everywhere on the site. */
export function publicTypeLabel(type: ContentType): PublicTypeLabel {
  return publicationTypeDef(publicationTypeFrom(type)).label.toUpperCase() as PublicTypeLabel;
}
