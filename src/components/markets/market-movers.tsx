"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Band } from "@/components/ui/band";
import { buttonClass } from "@/components/ui/button";
import { StanceChip, TickerChip } from "@/components/ui/chip";
import { DayChange } from "@/components/markets/day-change";
import { FollowTicker } from "@/components/markets/follow-control";
import { useMarketPeriod } from "@/components/markets/market-period";
import { price } from "@/lib/format";
import { periodWords } from "@/lib/markets/period";
import { coveredBefore, periodStart, rankMovers, videosFor } from "@/lib/markets/movers";
import type { CoverNote, MarketVideo, MoverRow } from "@/lib/markets/types";
import { ClipThumb } from "@/components/ui/clip-thumb";
import { coralPill } from "@/components/ui/chip";
import type { ContentType } from "@/lib/types";
import { shortName } from "@/lib/extension/names";

type Ranked = MoverRow & { change: number | null; before: CoverNote[] };

const TYPE_WORD: Record<ContentType, string> = {
  video: "video",
  research: "thesis",
  call: "brief",
  short_post: "brief",
};

function coverLine(n: number): string {
  if (n === 0) return "No one on Stoa covered it before the move";
  return `${n} ${n === 1 ? "creator" : "creators"} covered it before the move`;
}

function dateLabel(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(new Date(iso));
}

/**
 * The biggest winners and losers over the page's period, in two columns.
 * Each row says how many creators covered the name before the move; pointing
 * at a row lists them all, any stance, with the date. Stoa never marks who
 * was right: grading is retired. Under them, the newest Stoa video on any of
 * those names.
 */
export function MarketMovers({ rows, videos = [] }: { rows: MoverRow[]; videos?: MarketVideo[] }) {
  const live = useMarketPeriod();
  const period = live?.period ?? "1D";
  const moves = live?.moves ?? null;
  const [focus, setFocus] = useState<string | null>(null);

  const start = periodStart(period);
  const ranked: Ranked[] = rows.map((r) => ({
    ...r,
    change: period === "1D" ? r.changePercent : (moves?.[r.symbol]?.changePercent ?? null),
    before: coveredBefore(r.covers, start),
  }));
  const { winners, losers } = rankMovers(ranked);
  if (winners.length === 0 && losers.length === 0) return null;

  const all = [...winners, ...losers];
  const watch = videosFor(videos, all.map((r) => r.symbol));
  const current = all.find((r) => r.symbol === focus) ?? all[0];

  return (
    <Band
      title="Biggest winners and losers"
      accent="winners"
      block
      note={`The stocks on this page that moved most ${periodWords(period)}, and who on Stoa covered them before the move.`}
    >
      <div className="markets-movers">
        <MoverColumn title="Winners" rows={winners} current={current.symbol} onFocus={setFocus} />
        <MoverColumn title="Losers" rows={losers} current={current.symbol} onFocus={setFocus} />
        <aside className="markets-glance-panel" aria-live="polite">
          <MoverPanel row={current} words={periodWords(period)} />
        </aside>
      </div>
      {watch.length > 0 && <WatchStrip videos={watch} />}
    </Band>
  );
}

function MoverColumn({
  title,
  rows,
  current,
  onFocus,
}: {
  title: string;
  rows: Ranked[];
  current: string;
  onFocus: (symbol: string) => void;
}) {
  return (
    <div className="min-w-0">
      <h3 className="text-body font-semibold text-text">{title}</h3>
      {rows.length === 0 ? (
        <p className="mt-2 text-ticker text-text-mute">None on this page for this period.</p>
      ) : (
        <ul className="mt-2">
          {rows.map((r) => (
            <li
              key={r.symbol}
              className={r.symbol === current ? "markets-mover is-active" : "markets-mover"}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") onFocus(r.symbol);
              }}
              onFocus={() => onFocus(r.symbol)}
            >
              <Link href={`/markets/${encodeURIComponent(r.symbol)}`} className="markets-mover-main focus-ring">
                <span className="flex items-center gap-2">
                  <TickerChip ticker={r.symbol} />
                  <span className="min-w-0 flex-1 truncate text-body text-text">{shortName(r.symbol, r.company)}</span>
                  <DayChange percent={r.change} />
                </span>
                <span className="mt-1 block text-ticker text-text-mute">{coverLine(r.before.length)}</span>
              </Link>
              <FollowTicker ticker={r.symbol} solid />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MoverPanel({ row, words }: { row: Ranked; words: string }) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <TickerChip ticker={row.symbol} />
        <span className="font-display text-title font-bold text-text">{shortName(row.symbol, row.company)}</span>
      </div>
      <p className="mt-2 text-body text-text">
        {row.change != null && (
          <span
            className={`num font-display text-title font-bold tabular-nums ${row.change >= 0 ? "text-gain" : "text-loss"}`}
          >
            {row.change >= 0 ? "+" : ""}
            {row.change.toFixed(1)}%
          </span>
        )}{" "}
        <span className="text-ticker text-text-mute">{words}</span>
        {row.price != null && <span className="ml-2 num text-ticker tabular-nums text-text">{price(row.price)}</span>}
      </p>
      <p className="mt-5 text-ticker text-text-mute">Covered before the move</p>
      {row.before.length === 0 ? (
        <p className="mt-1 text-ticker text-text">No one on Stoa had covered it yet.</p>
      ) : (
        <ul className="mt-1">
          {row.before.map((c) => (
            <li key={c.reportId}>
              <Link href={`/report/${c.reportId}`} className="markets-cover focus-ring">
                <Avatar src={c.avatarUrl} name={c.name} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-ticker font-semibold text-text">{c.name}</span>
                  <span className="block text-ticker text-text-mute">
                    {TYPE_WORD[c.type]}, {dateLabel(c.publishedAt)}
                  </span>
                </span>
                {c.stance && <StanceChip direction={c.stance} />}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-ticker text-text-mute">Stoa lists everyone who covered it, any stance. It does not mark who was right.</p>
      <div className="mt-4">
        <Link href={`/markets/${encodeURIComponent(row.symbol)}`} className={buttonClass("ink", "sm")}>
          Open {row.symbol} <span aria-hidden>→</span>
        </Link>
      </div>
    </>
  );
}

function duration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** "Watch on these names": the newest Stoa video on each winner or loser that has one. */
function WatchStrip({ videos }: { videos: MarketVideo[] }) {
  return (
    <div className="mt-8">
      <h3 className="text-body font-semibold text-text">Watch on these names</h3>
      <ul className="markets-watch">
        {videos.map((v) => (
          <li key={v.reportId}>
            <Link href={`/report/${v.reportId}`} className="markets-watch-tile focus-ring">
              <span className="markets-watch-thumb">
                <ClipThumb src={v.thumbnailUrl} seed={v.analyst.id} />
                {v.durationSeconds > 0 && <span className="markets-watch-time num">{duration(v.durationSeconds)}</span>}
              </span>
              <span className="mt-2 flex items-center gap-2">
                <TickerChip ticker={v.ticker} />
                <span className="min-w-0 flex-1 truncate text-ticker text-text-mute">{v.analyst.displayName}</span>
              </span>
              <span className="markets-watch-headline mb-2">{v.headline}</span>
              <span className={`${coralPill} mt-auto self-start`}>Watch</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
