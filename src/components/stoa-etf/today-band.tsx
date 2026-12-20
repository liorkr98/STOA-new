import Link from "next/link";
import { cn } from "@/lib/design/cn";
import type { StoaEtf } from "@/lib/stoa-etf/types";
import { dayPct, moveClass, points } from "@/components/stoa-etf/format";

/**
 * The stocks that moved the Stoa ETF today, with their day change and the
 * index points each added or took away. Drawn on the ETF page.
 */
export function Movers({ etf }: { etf: StoaEtf }) {
  return (
    <div>
      <h3 className="text-body font-semibold text-text">Stocks that moved it</h3>
      {etf.movers.length ? (
        <ul className="mt-2 flex flex-col">
          {etf.movers.map((m) => (
            <li key={m.ticker} className="flex min-h-10 items-center justify-between gap-3">
              <Link href={`/markets/${m.ticker}`} className="focus-ring flex min-w-0 items-baseline gap-2 rounded-chip hover:underline">
                <span className="t-ticker text-ticker text-text">{m.ticker}</span>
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
