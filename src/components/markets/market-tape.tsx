"use client";

import Link from "next/link";
import { useState } from "react";
import { DayChange } from "@/components/markets/day-change";
import { Spark, useMarketPeriod } from "@/components/markets/market-period";
import { price } from "@/lib/format";
import { macroLevelLabel } from "@/lib/markets/instruments";
import { periodWords } from "@/lib/markets/period";
import { TAPE_GLOSSARY } from "@/lib/markets/tape-glossary";
import type { TapeQuote } from "@/lib/markets/types";

/**
 * The tape. Inside the app it holds still; the landing page is the one that
 * moves (the track is doubled there so the loop is seamless). With `explain`
 * on, pointing at an index, a commodity or a rate opens one plain sentence on
 * what that number measures, under the tape. A click still opens its page.
 * On Markets the moves follow the page's time switch, each with a small line.
 */
export function MarketTape({
  quotes,
  still = false,
  explain = false,
}: {
  quotes: TapeQuote[];
  still?: boolean;
  explain?: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [fresh, setFresh] = useState(true);
  const live = useMarketPeriod();
  if (quotes.length === 0) return null;

  const move = (q: TapeQuote) => {
    if (!live) return { change: q.changePercent, spark: [] as number[] };
    const m = live.moves?.[q.symbol];
    return {
      change: live.period === "1D" ? q.changePercent : (m?.changePercent ?? null),
      spark: m?.spark ?? [],
    };
  };

  const show = (symbol: string) => {
    if (!explain || !TAPE_GLOSSARY[symbol]) return;
    setFresh(open == null);
    setOpen(symbol);
  };

  const item = (q: TapeQuote, i: number, decorative: boolean) => {
    const { change, spark } = move(q);
    const body = (
      <>
        <span className="markets-tape-label">{q.label}</span>
        <span className="num tabular-nums text-text">
          {q.value == null ? (
            <span className="markets-pending">&ndash;&ndash;</span>
          ) : (
            (macroLevelLabel(q.symbol, q.value) ?? price(q.value))
          )}
        </span>
        {spark.length > 1 && (
          <Spark values={spark} change={change} width={44} height={16} className="markets-tape-spark" />
        )}
        <DayChange percent={change} />
      </>
    );
    const cls = "markets-tape-item";
    const hasNote = explain && !decorative && TAPE_GLOSSARY[q.symbol] != null;
    const handlers = hasNote
      ? {
          onMouseEnter: () => show(q.symbol),
          onFocus: () => show(q.symbol),
          "aria-describedby": open === q.symbol ? "markets-tape-note" : undefined,
        }
      : {};
    if (q.href && !decorative) {
      return (
        <Link key={`${q.symbol}-${i}`} href={q.href} className={`${cls} focus-ring rounded`} {...handlers}>
          {body}
        </Link>
      );
    }
    return (
      <span
        key={`${q.symbol}-${i}`}
        className={cls}
        aria-hidden={decorative || undefined}
        tabIndex={hasNote ? 0 : undefined}
        {...handlers}
      >
        {body}
      </span>
    );
  };

  const note = open ? TAPE_GLOSSARY[open] : null;
  const level = open ? quotes.find((q) => q.symbol === open) : null;
  const levelChange = level ? move(level).change : null;
  const words = live ? periodWords(live.period) : "today";

  return (
    <div
      className="markets-tape-wrap"
      onMouseLeave={() => setOpen(null)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(null);
      }}
    >
      <div
        className={still ? "markets-tape markets-tape-still" : "markets-tape"}
        aria-label="Market tape"
        style={
          {
            "--tape-duration": `${Math.max(40, quotes.length * 5)}s`,
          } as React.CSSProperties
        }
      >
        <div className="markets-tape-track">
          {quotes.map((q, i) => item(q, i, false))}
          {still ? null : quotes.map((q, i) => item(q, i, true))}
        </div>
      </div>
      {note && (
        <div
          id="markets-tape-note"
          role="note"
          className={fresh ? "markets-tape-note markets-tape-note-enter" : "markets-tape-note"}
        >
          <p className="text-body font-semibold text-text">What is {note.name}?</p>
          <p className="mt-1 text-body text-text">{note.plain}</p>
          {level?.value != null && (
            <p className="mt-2 text-ticker text-text-mute">
              Now {macroLevelLabel(level.symbol, level.value) ?? price(level.value)}
              {levelChange != null && `, ${levelChange >= 0 ? "+" : ""}${levelChange.toFixed(1)}% ${words}`}. Click it
              for the full page.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
