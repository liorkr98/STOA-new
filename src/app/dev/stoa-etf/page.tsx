import { DevAppShell } from "../_app-shell";
import { TodayEtf } from "@/components/today/today-etf";
import { ETF_RANGES, StoaEtfPage, type EtfRange } from "@/components/stoa-etf/etf-page";
import { fixtureStoaEtf } from "@/lib/stoa-etf/fixture";

/**
 * Dev-only Stoa ETF with fictional data: the Today block above the full page.
 * `?state=showcase` is the basket while the showcase list tops it up, with no
 * creators to name. `?range=month|all` switches the page's line.
 */
export default async function DevStoaEtf({ searchParams }: { searchParams: Promise<{ state?: string; range?: string }> }) {
  const { state, range: asked } = await searchParams;
  const etf = fixtureStoaEtf({ showcase: state === "showcase" });
  const range: EtfRange = ETF_RANGES.some((r) => r.key === asked) ? (asked as EtfRange) : "today";
  return (
    <DevAppShell>
      <div className="mx-auto w-full max-w-[var(--w-wide)]">
        <TodayEtf etf={etf} dateLabel="Sunday 20 December" />
        <div className="mt-20">
          <StoaEtfPage etf={etf} range={range} />
        </div>
      </div>
    </DevAppShell>
  );
}
