"use client";

import { useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { toast } from "sonner";
import { followAnalyst } from "@/app/actions/social";
import { Avatar } from "@/components/ui/avatar";
import { ClipThumb } from "@/components/ui/clip-thumb";
import { useWatchlist } from "@/lib/watchlist";
import { durationLabel, sinceLabel } from "@/lib/today/format";
import { labelCase } from "@/lib/design/label";
import { cn } from "@/lib/design/cn";
import { price as priceLabel } from "@/lib/format";
import { openOnPlainClick, useTodayWatch } from "@/components/today/today-watch";
import type { NewsItem } from "@/lib/market/types";
import type { TodayCreatorRow, TodayItem, TodaySectorTile, TodayTickerRow } from "@/lib/today/types";

/**
 * The suggestion blocks that sit between Today's posts. Every block follows
 * one rule (Bar, 2026-12-20): a white card with a 6px coral top edge, a
 * heading with exactly one key word in coral, grey tiles, and exactly one
 * small coral pill per tile for its action or what is new. Nothing else in
 * a block is coral; prices stay green and red.
 */

/** A block is only drawn with at least this many tiles. */
export const MIN_TILES = 4;

export function TodayBlock({
  label,
  title,
  note,
  children,
  className,
}: {
  label: string;
  title: ReactNode;
  note?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-label={label} className={cn("today-block p-5 md:p-6", className)}>
      <h2 className="t-headline text-text">{title}</h2>
      {note ? <p className="t-meta mt-1.5">{note}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

const TILE = "min-w-0 rounded-inner bg-surface-2 p-3";

function Coral({ children }: { children: ReactNode }) {
  return <span className="text-coral">{children}</span>;
}

function movePill(pct: number | null) {
  if (pct == null) return null;
  return (
    <span className={cn("num text-ticker font-semibold tabular-nums", pct >= 0 ? "text-gain" : "text-loss")}>
      {pct >= 0 ? "▲" : "▼"} {Math.abs(pct).toFixed(2)}%
    </span>
  );
}

/* ------------------------------------------------------------------ */

function FollowPill({ row, signedIn }: { row: TodayCreatorRow; signedIn: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [followed, setFollowed] = useState(false);

  const follow = () => {
    if (!signedIn) {
      router.push("/sign-in?next=/home");
      return;
    }
    setFollowed(true);
    start(async () => {
      try {
        const res = await followAnalyst(row.id);
        if ("error" in res) throw new Error(res.error);
      } catch (e) {
        setFollowed(false);
        toast.error(e instanceof Error ? e.message : "That follow did not stick. Try again.");
      }
    });
  };

  if (followed) {
    return (
      <span className="today-pill shrink-0" aria-live="polite">
        Following
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={follow}
      disabled={pending}
      aria-label={`Follow ${row.displayName}`}
      className="today-pill today-pill--coral focus-ring shrink-0"
    >
      Follow
    </button>
  );
}

/** Analysts the reader does not follow yet, trending first. */
export function CreatorsBlock({ rows, signedIn }: { rows: TodayCreatorRow[]; signedIn: boolean }) {
  if (rows.length < MIN_TILES) return null;
  return (
    <TodayBlock
      label="Analysts worth following"
      title={
        <>
          Analysts worth <Coral>following</Coral>
        </>
      }
      note={signedIn ? "Suggested for you, from who is publishing now" : "Who is publishing now"}
    >
      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(210px,1fr))]">
        {rows.map((row) => (
          <li key={row.id} className={cn(TILE, "flex items-center gap-2.5")}>
            <Link href={`/analyst/${row.handle}`} className="focus-ring flex min-w-0 flex-1 items-center gap-2.5 rounded-inner">
              <Avatar src={row.avatarUrl} name={row.displayName} size={40} />
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-body font-semibold text-text">{row.displayName}</span>
                <span className="t-meta block truncate">
                  {[row.beat, row.marker ? labelCase(row.marker) : null].filter(Boolean).join(" · ") || "Analyst"}
                </span>
              </span>
            </Link>
            <FollowPill row={row} signedIn={signedIn} />
          </li>
        ))}
      </ul>
    </TodayBlock>
  );
}

/**
 * Sectors with something published today. Picking one narrows the feed to it,
 * so Today fills with that sector; picking it again shows everything.
 */
export function SectorsBlock({
  tiles,
  picked,
  onPick,
}: {
  tiles: TodaySectorTile[];
  picked: string | null;
  onPick: (name: string | null) => void;
}) {
  if (tiles.length < MIN_TILES) return null;
  return (
    <TodayBlock
      label="Sectors with something new today"
      title={
        <>
          Sectors with something <Coral>new</Coral> today
        </>
      }
      note="Pick one to fill your Today with it"
    >
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
        {tiles.map((t) => {
          const on = picked === t.name;
          return (
            <li key={t.name} className="min-w-0">
              <button
                type="button"
                aria-pressed={on}
                onClick={() => onPick(on ? null : t.name)}
                className={cn(
                  TILE,
                  "focus-ring flex h-full w-full flex-col items-start gap-2 border-2 text-left",
                  on ? "border-text" : "border-transparent hover:border-border-strong",
                )}
              >
                <span className="w-full truncate text-body font-semibold text-text">{t.name}</span>
                <span className="today-pill today-pill--coral">{t.fresh} new</span>
                <span className="flex">
                  {t.faces.map((f) => (
                    <Avatar key={f.id} src={f.avatarUrl} name={f.displayName} size={24} className="-mr-1.5 ring-2 ring-surface-2" />
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </TodayBlock>
  );
}

/** Clips picking up fast right now. */
export function TrendingBlock({ items }: { items: TodayItem[] }) {
  const open = useTodayWatch();
  if (items.length < MIN_TILES) return null;
  return (
    <TodayBlock
      label="What everyone is watching"
      title={
        <>
          What everyone is <Coral>watching</Coral>
        </>
      }
      note="Clips picking up fast right now"
    >
      <ul className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        {items.map((it) => (
          <li key={it.reportId} className="min-w-0">
            <Link
              href={`/report/${it.reportId}`}
              onClick={openOnPlainClick(open, it.reportId)}
              className="focus-ring group relative block aspect-[4/5] overflow-hidden rounded-inner bg-surface-2"
            >
              <ClipThumb src={it.thumb?.thumbnailUrl ?? null} seed={it.author.id} />
              <span aria-hidden className="today-trend-shade" />
              {it.ticker ? <span className="today-on-picture t-ticker">{it.ticker}</span> : null}
              <span className="today-pill today-pill--coral today-trend-play">
                <Play size={10} fill="currentColor" strokeWidth={0} aria-hidden />
                Play
              </span>
              <span className="today-trend-caption">
                <span className="line-clamp-2 text-ticker font-semibold">{it.headline}</span>
                <span className="today-trend-meta mt-1 block truncate text-ticker">
                  {it.author.displayName}
                  {it.thumb?.durationSeconds ? ` · ${durationLabel(it.thumb.durationSeconds)}` : ""}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </TodayBlock>
  );
}

function WatchPill({ symbol }: { symbol: string }) {
  const { ready, has, toggle } = useWatchlist();
  const on = ready && has(symbol);
  if (on) {
    return (
      <button type="button" onClick={() => toggle(symbol)} className="today-pill focus-ring self-start" aria-pressed>
        Watching
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={() => toggle(symbol)}
      aria-pressed={false}
      aria-label={`Watch ${symbol}`}
      className="today-pill today-pill--coral focus-ring self-start"
    >
      Watch
    </button>
  );
}

/** The names with the most coverage on Stoa. */
export function TickersBlock({ rows }: { rows: TodayTickerRow[] }) {
  if (rows.length < MIN_TILES) return null;
  return (
    <TodayBlock
      label="The names everyone is covering"
      title={
        <>
          The names everyone is <Coral>covering</Coral>
        </>
      }
      note="The most covered names on Stoa"
    >
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {rows.map((t) => (
          <li key={t.symbol} className={cn(TILE, "flex flex-col gap-1.5")}>
            <span className="flex items-baseline justify-between gap-2">
              <Link href={`/markets/${encodeURIComponent(t.symbol)}`} className="focus-ring t-ticker rounded-chip text-text hover:underline">
                {t.symbol}
              </Link>
              {movePill(t.changePercent)}
            </span>
            <span className="t-meta truncate">
              {[t.company, t.price != null ? `$${priceLabel(t.price)}` : null].filter(Boolean).join(" · ")}
            </span>
            <span className="text-ticker text-text">
              {t.publications === 1 ? "1 piece" : `${t.publications} pieces`}
            </span>
            <WatchPill symbol={t.symbol} />
          </li>
        ))}
      </ul>
    </TodayBlock>
  );
}

/** Wire headlines, the one block that is not Stoa research, and says so. */
export function NewsBlock({ items }: { items: NewsItem[] }) {
  const shown = items.slice(0, 6);
  if (shown.length < MIN_TILES) return null;
  return (
    <TodayBlock
      label="Market news"
      title={
        <>
          What is <Coral>moving</Coral> the market
        </>
      }
      note="Wire headlines, not Stoa research"
    >
      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {shown.map((n) => (
          <li key={n.url} className={cn(TILE, "flex flex-col items-start gap-2")}>
            <p className="user-copy line-clamp-3 text-body font-semibold text-text">{n.headline}</p>
            <p className="t-meta">
              {n.source ?? "Yahoo Finance"}
              <span aria-hidden> · </span>
              {sinceLabel(n.datetime)}
            </p>
            <a
              href={n.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Read: ${n.headline}`}
              className="today-pill today-pill--coral focus-ring mt-auto"
            >
              Read
            </a>
          </li>
        ))}
      </ul>
    </TodayBlock>
  );
}
