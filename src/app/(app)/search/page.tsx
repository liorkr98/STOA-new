import type { Metadata } from "next";
import { Search } from "lucide-react";
import { ReportCard } from "@/components/report-card";
import { AnalystCard } from "@/components/analyst-card";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchForm } from "@/components/search/search-form";
import { searchAll } from "@/lib/db/search";
import { SearchTickerCard } from "@/components/search/search-ticker-card";
import { Band } from "@/components/ui/band";
import { PageHead } from "@/components/ui/page-head";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const results = q.trim() ? await searchAll(q) : null;

  const analysts = results ? results.analysts : [];

  const totalHits = results
    ? analysts.length + results.reports.length + results.tickers.length
    : 0;

  return (
    <div className="mx-auto w-full max-w-[var(--w-standard)] flex flex-col gap-8">
      <PageHead title="Search" sub="Find analysts, tickers, and published research." />

      <SearchForm initialQuery={q} />

      {!q.trim() ? (
        <EmptyState
          icon={<Search size={32} />}
          title="Search Stoa"
          body="Try a ticker like NVDA, an analyst name, or a topic in research summaries."
        />
      ) : results && totalHits === 0 ? (
        <EmptyState title={`No results for "${q}"`} body="Try a different ticker or analyst handle." />
      ) : results ? (
        <div className="flex flex-col gap-10">
          <p className="t-meta">
            <span className="num">{totalHits}</span> result{totalHits === 1 ? "" : "s"} for &ldquo;{q}&rdquo;
          </p>

          {results.tickers.length > 0 && (
            <Band title="Markets" accent="Markets" block className="band-flush">
              <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {results.tickers.map((t) => (
                  <SearchTickerCard key={t.ticker} ticker={t.ticker} name={t.name} sector={t.sector} />
                ))}
              </div>
            </Band>
          )}

          {analysts.length > 0 && (
            <Band title="Analysts" accent="Analysts" block className="band-flush">
              <div className="mt-2 grid gap-4 sm:grid-cols-2">
                {analysts.map((analyst) => (
                  <AnalystCard key={analyst.id} analyst={analyst} />
                ))}
              </div>
            </Band>
          )}

          {results.reports.length > 0 && (
            <Band title="Research" accent="Research" block className="band-flush">
              <div className="mt-2 flex flex-col gap-5">
                {results.reports.map((r) => (
                  <ReportCard key={r.id} report={r} />
                ))}
              </div>
            </Band>
          )}
        </div>
      ) : null}
    </div>
  );
}
