"use client";

import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { StanceChip } from "@/components/ui/chip";
import { ClipThumb } from "@/components/ui/clip-thumb";
import { ClipPendingThumb } from "@/components/video/clip-pending";
import { CartTap } from "@/components/interest-cart/cart-tap";
import { durationLabel, sinceLabel } from "@/lib/today/format";
import { labelCase } from "@/lib/design/label";
import { cn } from "@/lib/design/cn";
import type { TodayItem } from "@/lib/today/types";
import { openOnPlainClick, useTodayWatch } from "@/components/today/today-watch";

/**
 * The kinds of post in Today's feed:
 * - "headline": a thesis with a clip. The picture on top, the headline under it.
 * - "media": a clip with a line of text. The text first, the picture under it.
 * - "text": nothing to watch. The words are the post; a free thesis shows its
 *   opening paragraph.
 * - "locked": paid or members-only work the reader has not joined. The
 *   headline only, a few blurred lines and a coral Join to read.
 */
export type FeedCardKind = "headline" | "media" | "text" | "locked";

export function feedCardKind(item: TodayItem): FeedCardKind {
  if (item.locked) return "locked";
  if (!item.thumb) return "text";
  return item.type === "research" ? "headline" : "media";
}

/**
 * Picture shapes, from tall to wide. Seven of them, so in a feed of four
 * columns no two neighbours, across or down, ever share a shape and the rows
 * never line up.
 */
const RATIOS = ["4 / 5", "1 / 1", "9 / 14", "5 / 4", "3 / 4", "4 / 3", "2 / 3"];
const HEADLINE_RATIOS = ["16 / 10", "4 / 3", "16 / 9"];

/** A picture's shape, by the post's place in the feed so the feed is never a grid of equal frames. */
function ratioFor(item: TodayItem, kind: FeedCardKind, index: number): string {
  if (kind === "headline") return HEADLINE_RATIOS[index % HEADLINE_RATIOS.length];
  let h = 0;
  for (const ch of item.reportId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return RATIOS[(index * 3 + (h % 2)) % RATIOS.length];
}

/** "Thesis with video", "Video", "Thesis", "Brief": what the post is, in words. */
export function postLabel(item: TodayItem): string {
  const video = item.contentBadge.includes("Video");
  const thesis = item.contentBadge.includes("Thesis");
  const call = item.contentBadge.includes("Call");
  const base = call
    ? ["Call", item.callTimeframe].filter(Boolean).join(" · ")
    : thesis && video
      ? "Thesis with video"
      : thesis
        ? "Thesis"
        : video
          ? "Video"
          : item.type === "short_post"
            ? "Brief"
            : "Note";
  if (item.locked) return `${base} · for members`;
  if (thesis && !video && item.readMinutes) return `${base} · ${item.readMinutes} min read`;
  return base;
}

/**
 * The card. `stretch` is the height the feed adds so every gap under it is
 * the same size: a picture takes it as a taller frame, words as a little
 * space above the footer.
 */
export function FeedCard({
  item,
  move,
  context = null,
  stretch = 0,
  eager = false,
  index = 0,
}: {
  item: TodayItem;
  /** Today's move on the post's ticker, in percent, when there is a quote. */
  move: number | null;
  /** The ticker's market-context tag (earnings soon, a big move, near a 1-year high or low, in the Stoa ETF). */
  context?: string | null;
  stretch?: number;
  eager?: boolean;
  /** The post's place in the feed, which picks its picture's shape. */
  index?: number;
}) {
  const kind = feedCardKind(item);
  const href = `/report/${item.reportId}`;
  const open = useTodayWatch();
  const playable = Boolean(item.thumb && !item.thumb.processing);
  const short = item.headline.length <= 72;
  const tap = openOnPlainClick(open, item.reportId);

  if (kind === "locked") {
    return (
      <article className="flex h-full flex-col overflow-hidden rounded-panel border border-border bg-surface px-4 pb-3.5 pt-3.5">
        <Header item={item} context={context} />
        <h3 className="t-title mt-2.5 text-text">
          <Link href={href} onClick={tap} className="focus-ring rounded-inner">
            {item.headline}
          </Link>
        </h3>
        <span aria-hidden className="today-locked-lines mt-3">
          <span />
          <span />
          <span />
        </span>
        <span aria-hidden className={cn(stretch > 0 ? "flex-1" : "hidden")} />
        <Link href={href} onClick={tap} className="today-pill today-pill--coral focus-ring mt-3 self-start">
          {item.access === "paid" && item.price != null ? `Join to read · $${item.price}` : "Join to read"}
        </Link>
        <Footer item={item} move={move} context={context} />
      </article>
    );
  }
  const thesisText = kind === "text" && item.excerpt ? item.excerpt : null;

  const picture = item.thumb ? (
    <Link
      href={href}
      onClick={playable ? openOnPlainClick(open, item.reportId) : undefined}
      tabIndex={playable && open ? 0 : -1}
      aria-hidden={playable && open ? undefined : true}
      aria-label={playable && open ? `Play: ${item.headline}` : undefined}
      className={cn(
        "relative block overflow-hidden bg-surface-2 focus-ring",
        kind === "headline" ? "" : "mt-3 rounded-inner",
        stretch > 0 && "flex-[1_0_auto]",
      )}
      style={{ aspectRatio: ratioFor(item, kind, index) }}
    >
      {item.thumb.processing ? (
        <ClipPendingThumb />
      ) : (
        <ClipThumb src={item.thumb.thumbnailUrl} seed={item.author.id} loading={eager ? "eager" : "lazy"} />
      )}
      {item.ticker && kind !== "text" ? (
        <span className="today-on-picture t-ticker">
          {item.ticker}
          {item.direction ? ` ${item.direction === "long" ? "▲ Long" : item.direction === "short" ? "▼ Short" : "● Hold"}` : ""}
        </span>
      ) : null}
      {!item.thumb.processing && item.thumb.durationSeconds ? (
        <span className="today-duration num">{durationLabel(item.thumb.durationSeconds)}</span>
      ) : null}
      {!item.thumb.processing ? <span aria-hidden className="today-feed-play" /> : null}
    </Link>
  ) : null;

  return (
    <article className="flex h-full flex-col overflow-hidden rounded-panel border border-border bg-surface">
      {kind === "headline" ? picture : null}
      <div className={cn("flex min-h-0 flex-1 flex-col px-4 pb-3.5 pt-3.5")}>
        <Header item={item} context={context} />

        {kind === "headline" ? (
          <>
            <h3 className="t-title mt-2.5 text-text">
              <Link href={href} onClick={tap} className="focus-ring rounded-inner">
                {item.headline}
              </Link>
            </h3>
            {item.deck ? <p className="mt-1.5 line-clamp-3 text-body text-text-mute">{item.deck}</p> : null}
          </>
        ) : (
          <>
            <p className={cn("mt-2.5 text-text", kind === "text" && (short || thesisText) ? "t-title" : "text-body")}>
              <Link href={href} onClick={tap} className="focus-ring rounded-inner">
                {item.headline}
              </Link>
            </p>
            {thesisText ? (
              <p className="user-copy mt-2 line-clamp-6 text-body text-text-mute">{thesisText}</p>
            ) : kind === "text" && item.deck ? (
              <p className="mt-1.5 line-clamp-4 text-body text-text-mute">{item.deck}</p>
            ) : null}
            {item.ticker && kind === "text" ? (
              <span className="mt-2.5 flex">
                <StanceTag item={item} />
              </span>
            ) : null}
            {kind === "media" ? picture : null}
          </>
        )}

        <span aria-hidden className={cn(stretch > 0 && kind === "text" ? "flex-1" : "hidden")} />
        <Footer item={item} move={move} context={context} />
      </div>
    </article>
  );
}

function Header({ item, context }: { item: TodayItem; context: string | null }) {
  const marker = item.stageMarker ? labelCase(item.stageMarker) : null;
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Link href={`/analyst/${item.author.handle}`} className="focus-ring shrink-0 rounded-full">
        <Avatar src={item.author.avatarUrl} name={item.author.displayName} size={30} />
      </Link>
      <div className="min-w-0 flex-1 leading-tight">
        <Link
          href={`/analyst/${item.author.handle}`}
          className="focus-ring block truncate rounded-chip text-ticker font-semibold text-text"
        >
          {item.author.displayName}
        </Link>
        <p className="num truncate text-ticker text-text-mute">
          {sinceLabel(item.publishedAt)} · {postLabel(item)}
        </p>
      </div>
      {marker ? <span className="today-marker shrink-0">{marker}</span> : null}
      {context ? <span className="today-marker shrink-0">{context}</span> : null}
    </div>
  );
}

function StanceTag({ item }: { item: TodayItem }) {
  if (!item.ticker || !item.direction) return null;
  return <StanceChip direction={item.direction} />;
}

/** The post's tag with today's move, the stance when it has one, and the cart. */
function Footer({ item, move, context }: { item: TodayItem; move: number | null; context: string | null }) {
  const label = item.ticker ?? item.sector ?? item.themeTag ?? null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      {label ? (
        item.ticker ? (
          <Link href={`/markets/${encodeURIComponent(item.ticker)}`} className="today-tag focus-ring">
            <span className="t-ticker">{item.ticker}</span>
            {move != null ? (
              <span className={cn("num font-semibold", move >= 0 ? "text-gain" : "text-loss")}>
                {move >= 0 ? "▲" : "▼"}
                {Math.abs(move).toFixed(2)}%
              </span>
            ) : null}
          </Link>
        ) : (
          <span className="today-tag">{labelCase(label)}</span>
        )
      ) : null}
      {context ? <span className="today-marker">{context}</span> : null}
      {item.ticker ? (
        <span className="ml-auto">
          <CartTap ticker={item.ticker} from={{ id: item.reportId, title: item.headline, analyst: item.author.displayName }} />
        </span>
      ) : null}
    </div>
  );
}
