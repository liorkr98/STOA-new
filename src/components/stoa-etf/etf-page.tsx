import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { coralPill } from "@/components/ui/chip";
import { SectionHeading } from "@/components/ui/section-heading";
import { cn } from "@/lib/design/cn";
import { METHOD } from "@/lib/stoa-etf/method";
import type { StoaEtf, StoaEtfPoint } from "@/lib/stoa-etf/types";
import { EtfLine } from "@/components/stoa-etf/etf-line";
import { Movers } from "@/components/stoa-etf/today-band";
import { ETF_HREF, dayPct, levelLabel, moveClass, movePct, points } from "@/components/stoa-etf/format";

export const ETF_RANGES = [
  { key: "today", label: "Today" },
  { key: "month", label: "Month" },
  { key: "all", label: "Since start" },
] as const;

export type EtfRange = (typeof ETF_RANGES)[number]["key"];

const TZ = "Asia/Jerusalem";

function dayLabel(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: TZ }).format(new Date(iso));
}

function timeLabel(unix: number, withDay: boolean): string {
  return new Intl.DateTimeFormat("en-GB", {
    ...(withDay ? { day: "numeric", month: "short" } : { hour: "2-digit", minute: "2-digit" }),
    timeZone: TZ,
  }).format(new Date(unix * 1000));
}

function seriesFor(etf: StoaEtf, range: EtfRange): StoaEtfPoint[] {
  if (range === "today") return etf.intraday;
  if (range === "month") {
    const from = Date.now() / 1000 - 31 * 86_400;
    return etf.history.filter((p) => p.time >= from);
  }
  return etf.history;
}

/** The Stoa ETF's own page under Markets. */
export function StoaEtfPage({ etf, range }: { etf: StoaEtf; range: EtfRange }) {
  const series = seriesFor(etf, range);
  const rangeLabel = ETF_RANGES.find((r) => r.key === range)!.label;
  const chartBase = range === "today" ? etf.previousClose : (series[0]?.value ?? etf.level);
  const updated = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: TZ,
  }).format(new Date(etf.asOf));
  const stocks = etf.holdings.filter((h) => !h.benchmark);
  const benchmark = etf.holdings.find((h) => h.benchmark && h.weight > 0.0005);

  return (
    <article className="mx-auto w-full max-w-[var(--w-wide)] pb-16 pt-2 md:pt-4">
      <Link href="/markets" className="focus-ring rounded-chip text-ticker text-text-mute hover:text-text">
        <span aria-hidden>← </span>Markets
      </Link>
      <h1 className="t-display mt-3 text-text">
        Stoa <span className="text-coral">ETF</span>.
      </h1>
      <p className="mt-3 text-body text-text-mute">
        A basket of the stocks Stoa&apos;s creators back, priced from the real market. Updated {updated}, Israel time.
      </p>
      <div className="mt-5 h-px bg-border" />

      <section aria-label="The Stoa ETF's level" className="band-block mt-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="num t-headline tabular-nums text-text">{levelLabel(etf.level)}</p>
            <p className="num mt-1 text-body tabular-nums">
              <span className={cn("font-semibold", moveClass(etf.change))}>
                {movePct(etf.changePct)} ({points(etf.change)}) today
              </span>
              <span className="text-text-mute">
                {" · "}
                <span className={moveClass(etf.sinceStartPct)}>{movePct(etf.sinceStartPct)}</span> since it started at{" "}
                {METHOD.base} on {dayLabel(etf.startDate)}
              </span>
            </p>
          </div>
          <nav aria-label="Chart range" className="flex gap-1 rounded-chip bg-surface-2 p-1">
            {ETF_RANGES.map((r) => (
              <Link
                key={r.key}
                href={r.key === "today" ? ETF_HREF : `${ETF_HREF}?range=${r.key}`}
                aria-current={r.key === range ? "page" : undefined}
                scroll={false}
                className={cn(
                  "focus-ring rounded-chip px-3.5 py-1.5 text-ticker",
                  r.key === range ? "bg-surface font-semibold text-text" : "text-text-mute hover:text-text",
                )}
              >
                {r.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-5">
          {series.length >= 2 ? (
            <>
              <EtfLine
                points={series}
                label={`The Stoa ETF, ${rangeLabel.toLowerCase()}`}
                base={chartBase}
                baseLabel={range === "today" ? "Yesterday's close" : "Start"}
                intraday={range === "today"}
                height={280}
              />
              <RangeFacts series={series} base={chartBase} range={range} />
            </>
          ) : (
            <p className="t-meta py-16 text-center">The chart fills once the market has traded in this range.</p>
          )}
        </div>
      </section>

      <dl className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Fact label="Holdings" value={`${etf.stockCount} stocks`} />
        <Fact
          label={etf.creatorsCounted ? "Creators counted" : "Stances"}
          value={etf.creatorsCounted ? `${etf.creatorsCounted} now` : "Showcase list"}
        />
        <Fact label="Rebalanced" value="Monthly, on the 1st" />
        <Fact label="Next rebalance" value={dayLabel(etf.nextRebalance)} />
      </dl>

      <section aria-label="What moved it and who shaped it" className="mt-14">
        <SectionHeading title="What moved it and who shaped it" />
        <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="band-block">
            <Movers etf={etf} />
          </div>
          <div className="band-block">
            <ShapedMost etf={etf} />
          </div>
        </div>
      </section>

      <section aria-label="Holdings" className="mt-14">
        <div className="band-block overflow-x-auto">
          <SectionHeading
            title={<span className="text-coral">Holdings</span>}
            note={`${etf.stockCount} stocks, largest first. Weights move with prices between rebalances.`}
          />
          <table className="mt-4 w-full border-collapse text-body">
            <thead>
              <tr className="text-left text-ticker text-text-mute">
                <th scope="col" className="py-3 pr-4 font-medium">
                  Ticker
                </th>
                <th scope="col" className="hidden py-3 pr-4 font-medium sm:table-cell">
                  Company
                </th>
                <th scope="col" className="py-3 text-right font-medium">
                  Weight
                </th>
                <th scope="col" className="py-3 text-right font-medium">
                  Today
                </th>
              </tr>
            </thead>
            <tbody>
              {stocks.map((h) => (
                <tr key={h.ticker} className="border-t border-border">
                  <td className="py-3 pr-4">
                    <Link
                      href={`/markets/${h.ticker}`}
                      className="focus-ring rounded-chip t-ticker text-ticker text-text hover:underline"
                    >
                      {h.ticker}
                    </Link>
                  </td>
                  <td className="hidden py-3 pr-4 text-text sm:table-cell">{h.name}</td>
                  <td className="num py-3 text-right tabular-nums text-text">{(h.weight * 100).toFixed(1)}%</td>
                  <td className={cn("num py-3 text-right font-semibold tabular-nums", moveClass(h.dayPct))}>
                    {dayPct(h.dayPct)}
                  </td>
                </tr>
              ))}
              {benchmark ? (
                <tr className="border-t border-border">
                  <td className="py-3 pr-4">
                    <Link
                      href={`/markets/${benchmark.ticker}`}
                      className="focus-ring rounded-chip t-ticker text-ticker text-text hover:underline"
                    >
                      {benchmark.ticker}
                    </Link>
                  </td>
                  <td className="hidden py-3 pr-4 text-text-mute sm:table-cell">
                    S&amp;P 500 fund, holding what the caps leave unfilled
                  </td>
                  <td className="num py-3 text-right tabular-nums text-text">{(benchmark.weight * 100).toFixed(1)}%</td>
                  <td className={cn("num py-3 text-right font-semibold tabular-nums", moveClass(benchmark.dayPct))}>
                    {dayPct(benchmark.dayPct)}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-label="How it's built" className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="band-block">
          <SectionHeading
            title={
              <>
                How it&apos;s <span className="text-coral">built</span>
              </>
            }
          />
          <ol className="mt-4 list-decimal space-y-2 pl-5 text-body text-text">
            <li>
              Each creator&apos;s latest stance on a stock is one vote: long adds, short takes away, hold counts for
              nothing.
            </li>
            <li>A vote counts fully when it is posted, half after 45 days and not at all after 90.</li>
            <li>
              A stock can go in once at least {METHOD.minCreators} different creators have a live stance on it and it is
              worth more than about $2 billion.
            </li>
            <li>
              The stocks with the strongest long backing go in, up to {METHOD.maxHoldings}, sized by that backing, no
              stock above {METHOD.stockCap * 100}% and no sector above {METHOD.sectorCap * 100}%. Whatever that leaves
              unfilled sits in an S&amp;P 500 fund.
            </li>
            <li>It is rebalanced on the 1st of each month. A stock leaves only once it falls well out of the top.</li>
            <li>
              It started at {METHOD.base} on {dayLabel(etf.startDate)} and is priced from real market prices.
            </li>
          </ol>
          {etf.showcase ? (
            <p className="t-meta mt-4">
              Stoa is young, so real stances alone cannot fill the basket yet. Until they can, a fixed showcase list of
              stand-in stances tops it up. It names no one, and it switches off by itself once creators&apos; own
              stances qualify enough stocks.
            </p>
          ) : null}
        </div>
        <div className="self-start rounded-panel bg-surface-2 p-5">
          <h2 className="t-title text-text">For illustration only</h2>
          <p className="mt-2 text-body text-text-mute">
            The Stoa ETF shows what Stoa&apos;s creators are saying, as a basket. It is not a fund, it cannot be bought,
            and it is not investment advice. Stoa publishes analysis; it does not advise anyone or manage money.
          </p>
        </div>
      </section>
    </article>
  );
}

/**
 * The creators whose stances carry the most of the basket, most first. The
 * order comes from each one's share of the weight; no figure is shown.
 */
function ShapedMost({ etf }: { etf: StoaEtf }) {
  return (
    <div>
      <h3 className="t-title text-text">
        Creators who <span className="text-coral">shaped</span> it most
      </h3>
      {etf.creators.length ? (
        <ul className="mt-2 flex flex-col">
          {etf.creators.map((c) => (
            <li key={c.handle}>
              <Link
                href={`/analyst/${c.handle}`}
                className="focus-ring flex min-h-11 min-w-0 items-center gap-3 rounded-chip py-1"
              >
                <Avatar src={c.avatarUrl} name={c.name} size="sm" />
                <span className="min-w-0 flex-1 truncate text-body text-text">{c.name}</span>
                <span className="shrink-0 text-ticker text-text">
                  {c.stances.map((st, i) => (
                    <span key={st.ticker}>
                      {i ? ", " : ""}
                      <span aria-hidden>{st.direction === "long" ? "▲ " : "▼ "}</span>
                      <span className="sr-only">{st.direction === "long" ? "Long" : "Short"} </span>
                      <span className="t-ticker">{st.ticker}</span>
                    </span>
                  ))}
                </span>
                <span className={coralPill}>See their work</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="t-meta mt-2">
          {etf.showcase
            ? "The basket is held through the showcase list for now, which names no one. Creators appear here once their own stances carry its weight."
            : "No creator's stance carries weight in the basket yet."}
        </p>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-inner bg-surface-2 px-4 py-3">
      <dt className="t-meta">{label}</dt>
      <dd className="t-title mt-1 text-text">{value}</dd>
    </div>
  );
}

function RangeFacts({ series, base, range }: { series: StoaEtfPoint[]; base: number; range: EtfRange }) {
  const values = series.map((p) => p.value);
  const last = values[values.length - 1]!;
  const change = ((last - base) / base) * 100;
  const hi = Math.max(...values);
  const lo = Math.min(...values);
  const at = (v: number) => timeLabel(series[values.indexOf(v)]!.time, range !== "today");
  const words = range === "today" ? "today" : range === "month" ? "this month" : "since start";
  return (
    <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3 border-t border-border pt-4 md:grid-cols-4">
      <div>
        <dt className="t-meta">{range === "today" ? "Yesterday's close" : "Start of range"}</dt>
        <dd className="num mt-0.5 text-body font-semibold tabular-nums text-text">{levelLabel(base)}</dd>
      </div>
      <div>
        <dt className="t-meta">High</dt>
        <dd className="num mt-0.5 text-body tabular-nums text-text">
          <span className="font-semibold">{levelLabel(hi)}</span> <span className="t-meta">{at(hi)}</span>
        </dd>
      </div>
      <div>
        <dt className="t-meta">Low</dt>
        <dd className="num mt-0.5 text-body tabular-nums text-text">
          <span className="font-semibold">{levelLabel(lo)}</span> <span className="t-meta">{at(lo)}</span>
        </dd>
      </div>
      <div>
        <dt className="t-meta">Change {words}</dt>
        <dd className={cn("num mt-0.5 text-body font-semibold tabular-nums", moveClass(change))}>{movePct(change)}</dd>
      </div>
    </dl>
  );
}
