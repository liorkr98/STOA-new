"use client";

import Link from "next/link";
import { useState } from "react";
import { Band } from "@/components/ui/band";
import { coralPill } from "@/components/ui/chip";
import { DayChange } from "@/components/markets/day-change";
import { Spark, useMarketPeriod } from "@/components/markets/market-period";
import { price } from "@/lib/format";
import { basketChange, basketLine, periodWords } from "@/lib/markets/period";
import type { ThemeCard } from "@/lib/markets/types";

/**
 * Themes, one at a time: a row of theme chips, and the picked theme in the
 * spotlight with its basket line (its names at equal weight, prices only),
 * each name with its own small line, and its Stoa coverage this week. The
 * moves follow the page's time switch.
 */
export function ThemeSpotlight({ themes: all }: { themes: ThemeCard[] }) {
  const themes = all.filter((t) => t.constituents.length > 0);
  const [slug, setSlug] = useState<string | null>(null);
  const live = useMarketPeriod();
  if (themes.length === 0) return null;

  const theme = themes.find((t) => t.slug === slug) ?? themes[0];
  const period = live?.period ?? "1D";
  const moves = live?.moves ?? null;
  const rows = theme.constituents.map((c) => {
    const m = moves?.[c.symbol];
    return { ...c, change: period === "1D" ? c.changePercent : (m?.changePercent ?? null), spark: m?.spark ?? [] };
  });
  const change = basketChange(rows.map((r) => r.change));
  const line = basketLine(rows.map((r) => r.spark));

  return (
    <Band
      title="Themes"
      accent="Themes"
      block
      note="Ways into the market that are not a ticker you already know. Pick one."
      seeAllHref="/explore"
    >
      <div className="markets-spot-chips" role="group" aria-label="Pick a theme">
        {themes.map((t) => (
          <button
            key={t.slug}
            type="button"
            aria-pressed={t.slug === theme.slug}
            onClick={() => setSlug(t.slug)}
            className="markets-spot-chip focus-ring"
          >
            {t.name}
          </button>
        ))}
      </div>

      <div className="markets-spot">
        <div className="min-w-0">
          <h3 className="font-display text-title font-bold text-text">{theme.name}</h3>
          <p className="mt-1 text-body text-text-mute">{theme.deck}</p>
          <p className="mt-4 text-body text-text">
            {change == null ? (
              <span className="markets-pending">&ndash;&ndash;</span>
            ) : (
              <span
                className={`num font-display text-headline font-bold tabular-nums ${change >= 0 ? "text-gain" : "text-loss"}`}
              >
                {change >= 0 ? "+" : ""}
                {change.toFixed(1)}%
              </span>
            )}{" "}
            <span className="text-ticker text-text-mute">
              {periodWords(period)}, its {rows.length} {rows.length === 1 ? "name" : "names"} at equal weight
            </span>
          </p>
          {line.length > 1 && (
            <Spark values={line} change={change} width={520} height={120} className="markets-spot-line" />
          )}
          <p className="mt-4 text-ticker text-text-mute">{footLine(theme)}</p>
          <Link href={`/markets/theme/${theme.slug}`} className={`${coralPill} mt-4`}>
            Open the theme
          </Link>
        </div>

        <ul className="markets-spot-list">
          {rows.map((r) => (
            <li key={r.symbol}>
              <Link href={`/markets/${encodeURIComponent(r.symbol)}`} className="markets-spot-row focus-ring">
                <span className="markets-spot-ticker">{r.symbol}</span>
                <span className="min-w-0 flex-1 truncate text-ticker text-text-mute max-sm:sr-only">{r.company}</span>
                <span className="flex-1 sm:hidden" aria-hidden />
                {r.spark.length > 1 && <Spark values={r.spark} change={r.change} width={72} height={20} />}
                <span className="num w-20 text-right text-ticker tabular-nums text-text">
                  {r.price == null ? "\u2013\u2013" : price(r.price)}
                </span>
                <DayChange percent={r.change} />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Band>
  );
}

function footLine(theme: ThemeCard): string {
  const now = theme.publicationsThisWeek;
  const last = theme.publicationsLastWeek;
  if (now === 0 && last === 0) return "Quiet on Stoa these two weeks.";
  const pubs = `${now} Stoa ${now === 1 ? "publication" : "publications"} this week`;
  if (now === last) return `${pubs}, the same as last week.`;
  return `${pubs}, ${now > last ? "up" : "down"} from ${last} last week.`;
}
