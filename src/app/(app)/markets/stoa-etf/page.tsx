import type { Metadata } from "next";
import { getStoaEtf } from "@/lib/stoa-etf/build";
import { ETF_RANGES, StoaEtfPage, type EtfRange } from "@/components/stoa-etf/etf-page";

export const metadata: Metadata = {
  title: "Stoa ETF",
  description:
    "A basket of the stocks Stoa's creators back, priced from the real market. For illustration, not investable.",
};

export const revalidate = 60;

export default async function StoaEtfRoute({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range: asked } = await searchParams;
  const range: EtfRange = ETF_RANGES.some((r) => r.key === asked) ? (asked as EtfRange) : "today";
  const etf = await getStoaEtf();
  if (!etf) {
    return (
      <div className="mx-auto w-full max-w-[var(--w-wide)] pt-4">
        <h1 className="t-display text-text">Stoa ETF.</h1>
        <p className="t-title mt-10 text-text-mute">Prices are not reachable right now. Try again in a minute.</p>
      </div>
    );
  }
  return <StoaEtfPage etf={etf} range={range} />;
}
