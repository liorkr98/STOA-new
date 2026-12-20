import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { Band } from "@/components/ui/band";
import { PeriodChange } from "@/components/markets/market-period";
import { FollowTicker } from "@/components/markets/follow-control";
import { sinceLabel } from "@/lib/today/format";
import { compact, price } from "@/lib/format";
import type { EtfBandRow, CoveredRow, MarketRow, NewlyCoveredRow, ThemeCard } from "@/lib/markets/types";
import { StanceChip, TickerChip, coralPill } from "@/components/ui/chip";
import { CartTap } from "@/components/interest-cart/cart-tap";

function Px({ value }: { value: number | null }) {
  if (value == null) return <span className="markets-pending">No price</span>;
  return <span className="num tabular-nums">{price(value)}</span>;
}

export { MarketTape } from "@/components/markets/market-tape";

/* -------------------------------------------------------------- themes --- */

export function ExploreThemes({ themes: all }: { themes: ThemeCard[] }) {
  // A theme with no listed names (a rates theme, say) has nothing to show on a
  // card; it stays reachable from its own page and from See all.
  const themes = all.filter((t) => t.constituents.length > 0);
  if (themes.length === 0) return null;
  return (
    <Band
      title="Themes"
      accent="Themes"
      block
      note="Ways into the market that are not a ticker you already know."
      seeAllHref="/explore"
    >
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
                  <PeriodChange symbol={c.symbol} today={c.changePercent} />
                </Link>
              ))}
            </div>
            {(theme.publicationsThisWeek > 0 || theme.publicationsLastWeek > 0) && (
              <p className="markets-theme-foot">
                {theme.publicationsThisWeek} Stoa {theme.publicationsThisWeek === 1 ? "publication" : "publications"}{" "}
                this week
                <span aria-hidden> · </span>
                <span
                  title="This week against last: coverage volume, never a stance"
                  className={theme.publicationsThisWeek > theme.publicationsLastWeek ? "text-text" : "text-text-mute"}
                >
                  {theme.publicationsThisWeek > theme.publicationsLastWeek
                    ? "▲"
                    : theme.publicationsThisWeek < theme.publicationsLastWeek
                      ? "▼"
                      : "="}{" "}
                  vs {theme.publicationsLastWeek} last week
                </span>
              </p>
            )}
            <Link href={`/markets/theme/${theme.slug}`} className={`${coralPill} mt-3 self-start`}>
              Open the theme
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
      accent="looking"
      block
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
            <PeriodChange symbol={r.symbol} today={r.changePercent} />
            <span className="markets-row-meta num">
              {r.newPublications > 0 && `${r.newPublications} new · `}
              {r.analystCount} {r.analystCount === 1 ? "analyst" : "analysts"}
            </span>
            <span className="markets-row-meta num">
              {r.stancePublications === 0
                ? "No publications"
                : `${r.stancePublications} ${r.stancePublications === 1 ? "publication" : "publications"}`}
            </span>
            <FollowTicker ticker={r.symbol} solid />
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
      accent="Newly"
      block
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
              <span className="hidden text-ticker font-semibold text-text sm:inline">{r.analyst.displayName}</span>
            </Link>
            <StanceChip direction={r.direction} />
            <span className="markets-row-meta num">
              Covered {sinceLabel(r.coveredAt).replace(/^Just now$/, "just now")}
            </span>
            <FollowTicker ticker={r.symbol} solid />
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
      accent="ETFs"
      block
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
            <PeriodChange symbol={e.symbol} today={e.changePercent} />
            {e.publications > 0 && (
              <span className="markets-row-meta num">
                {e.publications} {e.publications === 1 ? "publication" : "publications"}
              </span>
            )}
            <FollowTicker ticker={e.symbol} solid />
          </div>
        ))}
      </div>
      <p className="markets-gap-note">Featured funds are curated. Any other fund is reachable through search.</p>
    </Band>
  );
}

/* ----------------------------------------------------------- uncovered --- */

export function ExploreUncovered({ rows }: { rows: MarketRow[] }) {
  if (rows.length === 0) return null;
  return (
    <Band title="Uncovered" accent="Uncovered" block note="Nobody on Stoa has covered these.">
      <div className="mt-2">
        {rows.map((r) => (
          <div key={r.symbol} className="markets-row">
            <Link href={`/markets/${r.symbol}`} className="markets-row-name focus-ring">
              <TickerChip ticker={r.symbol} />
              <span className="min-w-0 flex-1 truncate text-body text-text">{r.company}</span>
            </Link>
            <CartTap ticker={r.symbol} />
            <span className="num tabular-nums text-text-mute">
              {r.marketCap == null ? <span className="markets-pending">No market cap</span> : compact(r.marketCap)}
            </span>
            <span className="markets-row-meta num">No coverage yet</span>
            <FollowTicker ticker={r.symbol} solid />
          </div>
        ))}
      </div>
    </Band>
  );
}
