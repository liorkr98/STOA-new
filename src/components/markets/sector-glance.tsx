"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Band } from "@/components/ui/band";
import { buttonClass } from "@/components/ui/button";
import { TickerChip } from "@/components/ui/chip";
import { DayChange } from "@/components/markets/day-change";
import { FollowSector, FollowTicker } from "@/components/markets/follow-control";
import { Spark, useMarketPeriod } from "@/components/markets/market-period";
import { useHoldToPick } from "@/components/markets/sector-hold";
import { compact } from "@/lib/format";
import { periodScale, periodWords, type MarketPeriod } from "@/lib/markets/period";
import { sectorChange } from "@/lib/markets/sector-change";
import type { SectorLeader, SectorTile } from "@/lib/markets/types";
import { shortName } from "@/lib/extension/names";

interface View {
  words: string;
  scale: number;
  sparks: Record<string, { spark: number[] }> | null;
}

type Focus = { kind: "sector"; name: string } | { kind: "stock"; sector: string; symbol: string };

/** A green or red wash, stronger the further it moved. Price direction only. */
function tint(change: number | null, scale = 3): string {
  if (change == null || change === 0) return "var(--surface)";
  const strength = Math.min(Math.abs(change) / scale, 1);
  const pct = Math.round(8 + strength * (change > 0 ? 34 : 30));
  return `color-mix(in srgb, ${change > 0 ? "var(--up)" : "var(--down)"} ${pct}%, var(--surface))`;
}

function signed(n: number): string {
  return `${n >= 0 ? "+" : ""}${n.toFixed(1)}%`;
}

function Change({ value }: { value: number }) {
  return (
    <span className={`num font-display text-title font-bold tabular-nums ${value >= 0 ? "text-gain" : "text-loss"}`}>
      {signed(value)}
    </span>
  );
}

function sectorHref(name: string): string {
  return `/markets/sector/${encodeURIComponent(name)}`;
}

function coverageLine(n: number, subject: "sector" | "name"): string {
  if (n === 0) return subject === "sector" ? "Nobody on Stoa covers this sector yet." : "No Stoa coverage yet.";
  return `${n} Stoa ${n === 1 ? "publication" : "publications"}${subject === "sector" ? " on this sector" : ""}.`;
}

/**
 * "The market at a glance": the twelve sectors as cards, each washed green or
 * red by how its biggest companies moved over the page's period, with a strip
 * of those companies sized by market value. Pointing at a card or a company fills the
 * panel beside the grid; a click opens its page. On a phone there is no
 * panel, and a tap opens the page.
 */
export function SectorGlance({ sectors: today }: { sectors: SectorTile[] }) {
  const live = useMarketPeriod();
  const period: MarketPeriod = live?.period ?? "1D";
  const moves = live?.moves ?? null;
  const sectors = useMemo(() => {
    if (period === "1D") return today;
    return today.map((s) => {
      const leaders = s.leaders.map((l) => ({
        ...l,
        changePercent: moves?.[l.symbol]?.changePercent ?? null,
      }));
      return { ...s, leaders, changePercent: sectorChange(leaders) };
    });
  }, [today, period, moves]);
  const view: View = {
    words: periodWords(period),
    scale: periodScale(period),
    sparks: moves,
  };

  const first = sectors.find((s) => s.leaders.length > 0) ?? sectors[0];
  const [focus, setFocus] = useState<Focus | null>(null);
  if (!first) return null;

  const current: Focus = focus ?? { kind: "sector", name: first.name };
  const sector = sectors.find((s) => s.name === (current.kind === "sector" ? current.name : current.sector)) ?? first;
  const stock = current.kind === "stock" ? sector.leaders.find((l) => l.symbol === current.symbol) : undefined;

  return (
    <Band
      title="The market at a glance"
      accent="glance"
      block
      note={`Twelve sectors, shaded by how their biggest companies moved ${view.words}. The small boxes are those companies, sized by market value.`}
      seeAllHref="/explore"
    >
      <div className="markets-glance">
        <div className="markets-glance-grid">
          {sectors.map((s) => (
            <SectorCard
              key={s.name}
              sector={s}
              focus={current}
              view={view}
              onSector={() => setFocus({ kind: "sector", name: s.name })}
              onStock={(symbol) => setFocus({ kind: "stock", sector: s.name, symbol })}
            />
          ))}
        </div>
        <aside className="markets-glance-panel" aria-live="polite">
          {stock ? (
            <StockPanel sector={sector} stock={stock} view={view} />
          ) : (
            <SectorPanel sector={sector} view={view} />
          )}
        </aside>
      </div>
    </Band>
  );
}

function SectorCard({
  sector,
  focus,
  view,
  onSector,
  onStock,
}: {
  sector: SectorTile;
  focus: Focus;
  view: View;
  onSector: () => void;
  onStock: (symbol: string) => void;
}) {
  const active = focus.kind === "sector" && focus.name === sector.name;
  const total = sector.leaders.reduce((a, l) => a + (l.marketCap ?? 0), 0);
  const { ref: holdRef, handlers: holdHandlers, overlay: holdOverlay } = useHoldToPick(sector.leaders);
  return (
    <div
      ref={holdRef}
      {...holdHandlers}
      className={active ? "markets-glance-card is-active" : "markets-glance-card"}
      style={{ background: tint(sector.changePercent, view.scale) }}
    >
      {holdOverlay}
      <Link
        href={sectorHref(sector.name)}
        className="markets-glance-head focus-ring"
        draggable={false}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") onSector();
        }}
        onFocus={onSector}
      >
        <span className="text-body font-semibold text-text">{sector.name}</span>
        <span className="markets-glance-change num tabular-nums text-text">
          {sector.changePercent == null ? "\u2013\u2013" : signed(sector.changePercent)}
        </span>
        <span className="text-ticker text-text">
          {sector.publications === 0
            ? "No coverage yet"
            : `${sector.publications} Stoa ${sector.publications === 1 ? "publication" : "publications"}`}
        </span>
      </Link>
      <FollowSector sector={sector.name} solid className="markets-glance-follow" />
      {sector.leaders.length > 0 && (
        <div className="markets-glance-strip">
          {sector.leaders.map((l) => {
            const share = total > 0 && l.marketCap ? l.marketCap / total : 1 / sector.leaders.length;
            const on = focus.kind === "stock" && focus.symbol === l.symbol;
            return (
              <Link
                key={l.symbol}
                href={`/markets/${encodeURIComponent(l.symbol)}`}
                className={on ? "markets-glance-box is-active focus-ring" : "markets-glance-box focus-ring"}
                draggable={false}
                style={{
                  flexGrow: Math.max(share, 0.04),
                  background: tint(l.changePercent, view.scale),
                }}
                aria-label={`${l.company}${l.changePercent == null ? "" : `, ${signed(l.changePercent)} ${view.words}`}`}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") onStock(l.symbol);
                }}
                onFocus={() => onStock(l.symbol)}
              >
                {share >= 0.24 && <span className="markets-glance-ticker">{l.symbol}</span>}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SectorPanel({ sector, view }: { sector: SectorTile; view: View }) {
  const moving = [...sector.leaders]
    .filter((l) => l.changePercent != null)
    .sort((a, b) => Math.abs(b.changePercent ?? 0) - Math.abs(a.changePercent ?? 0))
    .slice(0, 4);
  return (
    <>
      <p className="text-ticker text-text-mute">Sector</p>
      <p className="mt-1 font-display text-title font-bold text-text">{sector.name}</p>
      {sector.changePercent != null && (
        <p className="mt-1 text-body text-text">
          <Change value={sector.changePercent} />{" "}
          <span className="text-ticker text-text-mute">{view.words}, across its biggest companies</span>
        </p>
      )}
      {moving.length > 0 && (
        <>
          <p className="mt-5 text-ticker text-text-mute">Moving it most</p>
          <ul className="mt-1">
            {moving.map((l) => (
              <li key={l.symbol}>
                <Link href={`/markets/${encodeURIComponent(l.symbol)}`} className="markets-glance-mover focus-ring">
                  <TickerChip ticker={l.symbol} />
                  <span className="min-w-0 flex-1 truncate text-ticker text-text">{shortName(l.symbol, l.company)}</span>
                  <DayChange percent={l.changePercent} />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-4 text-ticker text-text">{coverageLine(sector.publications, "sector")}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link href={sectorHref(sector.name)} className={buttonClass("ink", "sm")}>
          Open {sector.name} <span aria-hidden>→</span>
        </Link>
        <FollowSector sector={sector.name} solid />
      </div>
    </>
  );
}

function StockPanel({ sector, stock, view }: { sector: SectorTile; stock: SectorLeader; view: View }) {
  const spark = view.sparks?.[stock.symbol]?.spark ?? [];
  return (
    <>
      <p className="text-ticker text-text-mute">{sector.name}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <TickerChip ticker={stock.symbol} />
        <span className="font-display text-title font-bold text-text">{shortName(stock.symbol, stock.company)}</span>
      </div>
      {stock.changePercent != null && (
        <p className="mt-2 text-body text-text">
          <Change value={stock.changePercent} /> <span className="text-ticker text-text-mute">{view.words}</span>
        </p>
      )}
      {spark.length > 1 && (
        <Spark values={spark} change={stock.changePercent} width={260} height={56} className="markets-glance-spark" />
      )}
      {stock.marketCap != null && (
        <p className="markets-glance-fact">
          <span className="text-text-mute">Market value</span>
          <span className="num tabular-nums text-text">${compact(stock.marketCap)}</span>
        </p>
      )}
      <p className="mt-4 text-ticker text-text">{coverageLine(stock.publications, "name")}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Link href={`/markets/${encodeURIComponent(stock.symbol)}`} className={buttonClass("ink", "sm")}>
          Open {stock.symbol} <span aria-hidden>→</span>
        </Link>
        <FollowTicker ticker={stock.symbol} solid />
      </div>
    </>
  );
}
