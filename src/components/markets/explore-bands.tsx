import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Band } from "@/components/ui/band";
import { DayChange } from "@/components/markets/day-change";
import { FollowSector, FollowTicker } from "@/components/markets/follow-control";
import { sinceLabel } from "@/lib/today/format";
import { compact, price } from "@/lib/format";
import { macroLevelLabel } from "@/lib/markets/instruments";
import type {
  EtfBandRow,
  CoveredRow,
  MarketRow,
  NewlyCoveredRow,
  SectorTile,
  TapeQuote,
  ThemeCard,
} from "@/lib/markets/types";
import { StanceChip, TickerChip } from "@/components/ui/chip";
import { CartTap } from "@/components/interest-cart/cart-tap";

function Px({ value }: { value: number | null }) {
  if (value == null) return <span className="markets-pending">No price</span>;
  return <span className="num tabular-nums">{price(value)}</span>;
}

/* ---------------------------------------------------------------- tape --- */

export function MarketTape({ quotes, still = false }: { quotes: TapeQuote[]; still?: boolean }) {
  if (quotes.length === 0) return null;
  // Doubled so the loop is seamless; the second copy is decoration.
  // Inside the app the tape holds still. The landing page is the one that moves.
  const item = (q: TapeQuote, i: number, decorative: boolean) => {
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
        <DayChange percent={q.changePercent} />
      </>
    );
    const cls = "markets-tape-item";
    if (q.href && !decorative) {
      return (
        <Link key={`${q.symbol}-${i}`} href={q.href} className={`${cls} focus-ring rounded`}>
          {body}
        </Link>
      );
    }
    return (
      <span key={`${q.symbol}-${i}`} className={cls} aria-hidden={decorative || undefined}>
        {body}
      </span>
    );
  };
  return (
    <div
      className={still ? "markets-tape markets-tape-still" : "markets-tape"}
      aria-label="Market tape"
      style={{ "--tape-duration": `${Math.max(40, quotes.length * 5)}s` } as React.CSSProperties}
    >
      <div className="markets-tape-track">
        {quotes.map((q, i) => item(q, i, false))}
        {still ? null : quotes.map((q, i) => item(q, i, true))}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------- themes --- */

export function ExploreThemes({ themes }: { themes: ThemeCard[] }) {
  if (themes.length === 0) return null;
  return (
    <Band title="Themes" note="Ways into the market that are not a ticker you already know." seeAllHref="/explore">
      <div className="markets-theme-grid">
        {themes.map((theme) => (
          <article key={theme.slug} className="markets-theme">
            <h3 className="markets-theme-name">{theme.name}</h3>
            <p className="markets-theme-deck">{theme.deck}</p>
            <div className="markets-theme-list">
              {theme.constituents.map((c) => (
                <Link key={c.symbol} href={`/markets/${c.symbol}`} className="markets-theme-row focus-ring">
                  <span className="num w-14 shrink-0 font-semibold">{c.symbol}</span>
                  <span className="flex-1 text-right">
                    <Px value={c.price} />
                  </span>
                  <DayChange percent={c.changePercent} />
                </Link>
              ))}
            </div>
            <p className="markets-theme-foot">
              {theme.publicationsThisWeek} Stoa{" "}
              {theme.publicationsThisWeek === 1 ? "publication" : "publications"} this week
              <span aria-hidden> · </span>
              <span
                title="This week against last: coverage volume, never a stance"
                className={
                  theme.publicationsThisWeek > theme.publicationsLastWeek
                    ? "text-text"
                    : "text-text-mute"
                }
              >
                {theme.publicationsThisWeek > theme.publicationsLastWeek
                  ? "▲"
                  : theme.publicationsThisWeek < theme.publicationsLastWeek
                    ? "▼"
                    : "="}{" "}
                vs {theme.publicationsLastWeek} last week
              </span>
            </p>
            <Link href={`/markets/theme/${theme.slug}`} className="band-see-all focus-ring mt-2 inline-block">
              The theme <span aria-hidden className="more-arrow">→</span>
            </Link>
          </article>
        ))}
      </div>
    </Band>
  );
}

/* ------------------------------------------------------------- covered --- */

export function ExploreCovered({ rows }: { rows: CoveredRow[] }) {
  if (rows.length === 0) return null;
  return (
    <Band
      title="Where analysts are looking"
      note="The names carrying the most Stoa coverage right now."
      seeAllHref="/explore"
    >
      <div className="mt-2">
        {rows.map((r) => (
          <div key={r.symbol} className="markets-row">
            <Link href={`/markets/${r.symbol}`} className="markets-row-name focus-ring">
              <TickerChip ticker={r.symbol} />
              <span className="min-w-0 flex-1 truncate text-body text-text">{r.company}</span>
            </Link>
            <CartTap ticker={r.symbol} />
            <Px value={r.price} />
            <DayChange percent={r.changePercent} />
            <span className="markets-row-meta num">
              {r.newPublications} new · {r.analystCount}{" "}
              {r.analystCount === 1 ? "analyst" : "analysts"}
            </span>
            <span className="markets-row-meta num">
              {r.stancePublications === 0
                ? "No publications"
                : `${r.stancePublications} ${r.stancePublications === 1 ? "publication" : "publications"}`}
            </span>
            <FollowTicker ticker={r.symbol} />
          </div>
        ))}
      </div>
    </Band>
  );
}

/* -------------------------------------------------------- newly covered --- */

export function ExploreNewlyCovered({ rows }: { rows: NewlyCoveredRow[] }) {
  if (rows.length === 0) return null;
  return (
    <Band
      title="Newly covered"
      note="Names that just received their first publication on Stoa."
      seeAllHref="/explore"
    >
      <div className="mt-2">
        {rows.map((r) => (
          <div key={r.symbol} className="markets-row">
            <Link href={`/markets/${r.symbol}`} className="markets-row-name focus-ring">
              <TickerChip ticker={r.symbol} />
              <span className="min-w-0 flex-1 truncate text-body text-text">{r.company}</span>
            </Link>
            <CartTap ticker={r.symbol} />
            <Link
              href={`/analyst/${r.analyst.handle}`}
              className="focus-ring inline-flex items-center gap-2.5 rounded-button"
            >
              <Avatar src={r.analyst.avatarUrl} name={r.analyst.displayName} size="sm" />
              <span className="hidden text-ticker font-semibold text-text sm:inline">
                {r.analyst.displayName}
              </span>
            </Link>
            <StanceChip direction={r.direction} />
            <span className="markets-row-meta num">Covered {sinceLabel(r.coveredAt).replace(/^Just now$/, "just now")}</span>
          </div>
        ))}
      </div>
    </Band>
  );
}

/* ------------------------------------------------------------- sectors --- */

export function ExploreSectors({ sectors }: { sectors: SectorTile[] }) {
  if (sectors.length === 0) return null;
  return (
    <Band title="Sectors" note="The whole market, twelve ways." seeAllHref="/explore">
      <div className="markets-sector-grid">
        {sectors.map((s) => (
          <div key={s.name} className="markets-sector">
            <Link
              href={`/markets/sector/${encodeURIComponent(s.name)}`}
              className="focus-ring flex items-baseline justify-between gap-2 rounded-button"
            >
              <span className="markets-sector-name">{s.name}</span>
            </Link>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="markets-row-meta num">
                {s.publications === 0
                  ? "No coverage yet"
                  : `${s.publications} ${s.publications === 1 ? "publication" : "publications"}`}
              </span>
              <FollowSector sector={s.name} />
            </div>
          </div>
        ))}
      </div>
    </Band>
  );
}

/* ---------------------------------------------------------------- ETFs --- */

/**
 * The featured funds are curated in `CURATED_ETFS` rather than read from the
 * instrument table, which is equities only. Every other fund the provider
 * recognizes is reachable through search.
 *
 * The band used to be titled "by Stoa activity" and every row printed its
 * publication count, which read as "0 PUBLICATIONS" five times over while no
 * analyst had covered a fund. It now leads with the live day change, and a
 * coverage count appears only on a fund that actually has coverage.
 */
export function ExploreEtfs({ rows }: { rows: EtfBandRow[] }) {
  if (rows.length === 0) return null;

  return (
    <Band
      title="ETFs"
      note="Funds worth watching, and the Stoa coverage on them."
      seeAllHref="/markets"
    >
      <div className="mt-2">
        {rows.map((e) => (
          <div key={e.symbol} className="markets-row">
            <Link href={`/markets/${e.symbol}`} className="markets-row-name focus-ring">
              <TickerChip ticker={e.symbol} />
              <span className="min-w-0 flex-1 truncate text-body text-text">{e.name}</span>
            </Link>
            <CartTap ticker={e.symbol} />
            <DayChange percent={e.changePercent} />
            {e.publications > 0 && (
              <span className="markets-row-meta num">
                {e.publications} {e.publications === 1 ? "publication" : "publications"}
              </span>
            )}
            <FollowTicker ticker={e.symbol} />
          </div>
        ))}
      </div>
      <p className="markets-gap-note">
        Featured funds are curated. Any other fund is reachable through search.
      </p>
    </Band>
  );
}

/* ----------------------------------------------------------- uncovered --- */

export function ExploreUncovered({ rows }: { rows: MarketRow[] }) {
  if (rows.length === 0) return null;
  return (
    <Band title="Uncovered" note="Nobody on Stoa has covered these.">
      <div className="mt-2">
        {rows.map((r) => (
          <div key={r.symbol} className="markets-row">
            <Link href={`/markets/${r.symbol}`} className="markets-row-name focus-ring">
              <TickerChip ticker={r.symbol} />
              <span className="min-w-0 flex-1 truncate text-body text-text">{r.company}</span>
            </Link>
            <CartTap ticker={r.symbol} />
            <span className="num tabular-nums text-text-mute">
              {r.marketCap == null ? (
                <span className="markets-pending">No market cap</span>
              ) : (
                compact(r.marketCap)
              )}
            </span>
            <span className="markets-row-meta num">No coverage yet</span>
            <FollowTicker ticker={r.symbol} />
          </div>
        ))}
      </div>
    </Band>
  );
}
