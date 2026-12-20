import Link from "next/link";
import { Avatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/design/cn";
import { getStoaEtf } from "@/lib/stoa-etf/build";
import type { StoaEtf, StoaEtfMoverStance } from "@/lib/stoa-etf/types";
import { ETF_HREF, dayPct, levelLabel, moveClass, points } from "@/components/stoa-etf/format";

/** Streamed into Today, so prices never hold the page back. */
export async function TodayEtfSlot({ dateLabel, className }: { dateLabel: string; className?: string }) {
  const etf = await getStoaEtf();
  return etf ? <TodayEtf etf={etf} dateLabel={dateLabel} className={className} /> : null;
}

const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
const count = (n: number) => WORDS[n] ?? String(n);

function firstNames(names: string[]): string {
  const first = names.map((n) => n.split(" ")[0]);
  if (first.length <= 1) return first.join("");
  return `${first.slice(0, -1).join(", ")} and ${first[first.length - 1]}`;
}

/**
 * The top of Today: the Stoa ETF's level, its move in green or red, and the
 * stocks that moved it with the analyst whose stance holds each one. The one
 * block on the page that is always there, drawn in the blocks' style: a white
 * card, a coral edge along the top, one word of the heading in coral, and one
 * coral pill per tile for its action.
 */
export function TodayEtf({ etf, dateLabel, className }: { etf: StoaEtf; dateLabel: string; className?: string }) {
  const up = etf.changePct >= 0;
  const movers = etf.movers.slice(0, 3).map((m) => ({
    ...m,
    stance: etf.moverStances.find((s) => s.ticker === m.ticker) ?? null,
  }));
  const called = movers.filter((m) => m.stance);
  const people = [...new Map(called.map((m) => [m.stance!.creator.handle, m.stance!.creator])).values()];

  return (
    <section
      aria-label="The Stoa ETF today"
      className={cn("today-block flex flex-col overflow-hidden md:flex-row md:items-stretch", className)}
    >
      <div className="min-w-0 flex-1 p-6 md:p-10">
        <div className="flex items-center gap-3">
          {people.length ? (
            <span className="flex">
              {people.slice(0, 3).map((p) => (
                <Avatar key={p.handle} src={p.avatarUrl} name={p.name} size={30} className="-mr-2 ring-2 ring-surface" />
              ))}
            </span>
          ) : null}
          <p className="t-meta min-w-0 truncate pl-2">{dateLabel} · the Stoa ETF</p>
        </div>

        <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-body font-semibold text-text">Stoa ETF</span>
          <span className="num t-headline tabular-nums text-text">{levelLabel(etf.level)}</span>
          <span className={cn("num text-body font-semibold tabular-nums", moveClass(etf.change))}>
            {points(etf.change)} today
          </span>
        </div>

        <h2 className="today-etf-h mt-3 text-text">
          <span className={moveClass(etf.changePct)}>
            {up ? "Up" : "Down"} {Math.abs(etf.changePct).toFixed(2)}%
          </span>{" "}
          {called.length
            ? `today, on ${count(called.length)} ${called.length === 1 ? "name" : "names"} our analysts called.`
            : "today."}
        </h2>
        {people.length ? (
          <p className="mt-4 max-w-[46ch] text-body text-text-mute">
            {firstNames(people.map((p) => p.name))} posted on the stocks that moved the ETF most. See what they said,
            and what is inside it.
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link href={ETF_HREF} className={buttonClass("ink", "md")}>
            Open the ETF
          </Link>
          <span className="t-meta">For illustration, not investable</span>
        </div>
      </div>

      {movers.length ? (
        <div className="flex shrink-0 flex-col justify-center gap-3 px-6 pb-6 md:w-[420px] md:py-10 md:pl-0 md:pr-10 max-md:hidden">
          <p className="t-meta">
            What <span className="font-semibold text-coral">moved</span> it today
          </p>
          {movers.map((m) => (
            <Mover key={m.ticker} ticker={m.ticker} pct={m.dayPct} stance={m.stance} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function Mover({ ticker, pct, stance }: { ticker: string; pct: number; stance: StoaEtfMoverStance | null }) {
  return (
    <div className="flex items-center gap-4 rounded-inner bg-surface-2 px-4 py-3.5">
      <Link
        href={`/markets/${encodeURIComponent(ticker)}`}
        className="focus-ring t-ticker w-14 shrink-0 rounded-chip text-text hover:underline"
      >
        {ticker}
      </Link>
      <span className={cn("num w-16 shrink-0 text-ticker font-semibold tabular-nums", moveClass(pct))}>{dayPct(pct)}</span>
      <span className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        {stance ? (
          <>
            <span className="truncate text-ticker font-semibold text-text">{stance.creator.name}</span>
            <Link href={`/report/${stance.reportId}`} className="today-pill today-pill--coral focus-ring">
              See their take
            </Link>
          </>
        ) : (
          <span className="t-meta">No stance on it yet</span>
        )}
      </span>
    </div>
  );
}
