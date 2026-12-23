"use client";

import { useState } from "react";
import { Band } from "@/components/ui/band";
import { FeedCard } from "@/components/today/feed-card";
import type { TodayAnalyst, TodayItem } from "@/lib/today/types";
import type { AccessType, ContentType, Direction } from "@/lib/types";

export interface PreviewAuthor {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
}

/**
 * How the piece being written will sit on Today, drawn by Today's own card
 * so it cannot drift from the real thing. It updates as the creator types.
 * Nothing in it can be pressed: it is a picture of the post, not the post.
 */
export function TodayPreview({
  author,
  type,
  headline,
  deck,
  excerpt,
  ticker,
  direction,
  access,
  readMinutes,
  className,
  callTimeframe = null,
  title = "How it looks on Today",
  accent = "Today",
}: {
  author: PreviewAuthor;
  type: ContentType;
  headline: string;
  deck: string | null;
  /** The opening words of a thesis, plain text. */
  excerpt: string | null;
  ticker: string | null;
  direction: Direction | null;
  access: AccessType;
  readMinutes: number | null;
  /** A Call's timeframe in words. */
  callTimeframe?: string | null;
  className?: string;
  title?: string;
  accent?: string;
}) {
  const [now] = useState(() => new Date().toISOString());
  const analyst: TodayAnalyst = {
    id: author.id,
    handle: author.handle,
    displayName: author.displayName,
    avatarUrl: author.avatarUrl,
  } as TodayAnalyst;
  const item: TodayItem = {
    reportId: "compose-preview",
    type,
    ticker: ticker || null,
    direction: ticker ? direction : null,
    contentBadge: callTimeframe ? ["Call"] : type === "research" ? ["Thesis"] : type === "video" ? ["Video"] : [],
    callTimeframe,
    headline: headline.trim() || "Your headline",
    deck: deck?.trim() || null,
    author: analyst,
    publishedAt: now,
    access,
    price: null,
    saved: false,
    thumb: null,
    excerpt: access === "free" ? excerpt?.trim() || null : null,
    readMinutes,
    locked: false,
  };
  return (
    <Band block className={className ?? "band-flush md:!px-5 md:!pb-5 md:!pt-4"} title={title} accent={accent}>
      <div className="rounded-inner bg-surface-2 p-3">
        <div inert className="pointer-events-none select-none">
          <FeedCard item={item} move={null} />
        </div>
      </div>
    </Band>
  );
}
