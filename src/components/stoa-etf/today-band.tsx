import Link from "next/link";
import { SectionHeading } from "@/components/ui/section-heading";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/design/cn";
import { getStoaEtf } from "@/lib/stoa-etf/build";
import type { StoaEtf } from "@/lib/stoa-etf/types";
import { EtfLine } from "@/components/stoa-etf/etf-line";
import { ETF_HREF, dayPct, levelLabel, moveClass, movePct, points } from "@/components/stoa-etf/format";

/** Streamed into Today, so prices never hold the page back. */
export async function StoaEtfTodaySlot({ className }: { className?: string }) {
  const etf = await getStoaEtf();
  return etf ? <StoaEtfTodayBand etf={etf} className={className} /> : null;
}

/**
 * Today's band for the Stoa ETF: where it stands, its path today, the stocks
 * that moved it and the creators whose stances hold those stocks.
 */
export function StoaEtfTodayBand({ etf, className }: { etf: StoaEtf; className?: string }) {
  return (
    <section aria-label="The Stoa ETF today" className={className}>
      <SectionHeading
        title="The Stoa ETF today"
        note="A basket built from creators' stances on Stoa. For illustration, not investable."
        href={ETF_HREF}
        linkLabel="Open the ETF"
      />
      <Card className="mt-5 p-5 md:p-6">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:gap-8">
          <div className="shrink-0">
            <p className="num t-headline tabular-nums text-text">{levelLabel(etf.level)}</p>
            <p className={cn("num mt-1 text-body font-semibold tabular-nums", moveClass(etf.change))}>
              {movePct(etf.changePct)} <span className="font-normal">({points(etf.change)}) today</span>
            </p>
          </div>
          <EtfLine points={etf.intraday} label="The Stoa ETF today" height={72} className="min-w-0 flex-1" />
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-2">
          <Movers etf={etf} />
          <Behind etf={etf} />
        </div>
      </Card>
    </section>
  );
}

export function Movers({ etf }: { etf: StoaEtf }) {
  return (
    <div>
      <h3 className="text-body font-semibold text-text">Stocks that moved it</h3>
      {etf.movers.length ? (
        <ul className="mt-2 flex flex-col">
          {etf.movers.map((m) => (
            <li key={m.ticker} className="flex min-h-10 items-center justify-between gap-3">
              <Link href={`/markets/${m.ticker}`} className="focus-ring flex min-w-0 items-baseline gap-2 rounded-chip hover:underline">
                <span className="font-mono text-ticker font-semibold text-text">{m.ticker}</span>
                <span className={cn("num text-ticker tabular-nums", moveClass(m.dayPct))}>{dayPct(m.dayPct)}</span>
              </Link>
              <span className={cn("num shrink-0 text-ticker font-semibold tabular-nums", moveClass(m.points))}>
                {points(m.points)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="t-meta mt-2">No moves yet today.</p>
      )}
    </div>
  );
}

export function Behind({ etf }: { etf: StoaEtf }) {
  return (
    <div>
      <h3 className="text-body font-semibold text-text">Creators behind those stocks</h3>
      {etf.moverStances.length ? (
        <ul className="mt-2 flex flex-col">
          {etf.moverStances.map((s) => (
            <li key={`${s.ticker}-${s.reportId}`} className="flex min-h-10 items-center gap-3">
              <Link href={`/analyst/${s.creator.handle}`} className="focus-ring flex min-w-0 flex-1 items-center gap-2.5 rounded-chip">
                <Avatar src={s.creator.avatarUrl} name={s.creator.name} size="sm" />
                <span className="truncate text-body text-text">{s.creator.name}</span>
              </Link>
              <Link href={`/report/${s.reportId}`} className="focus-ring shrink-0 rounded-chip text-ticker text-text hover:underline">
                <span aria-hidden>{s.direction === "long" ? "▲" : "▼"} </span>
                <span className="sr-only">{s.direction === "long" ? "Long" : "Short"} </span>
                <span className="font-mono font-semibold">{s.ticker}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="t-meta mt-2">
          {etf.showcase
            ? "Today's movers are held through the showcase list, which names no one. Creators appear here once their own stances hold a mover."
            : "No creator has a live stance on today's movers."}
        </p>
      )}
    </div>
  );
}
