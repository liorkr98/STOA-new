import "server-only";

import { getQuotesBatch } from "@/lib/engine/market";
import { getStoaEtf } from "@/lib/stoa-etf/build";
import { contextTag, type ContextQuote } from "@/lib/today/context-tags";

/**
 * The market tag for each symbol that has one, from its quote and the Stoa ETF
 * basket. Quotes already in hand are reused; a failed lookup leaves symbols
 * untagged rather than failing the surface.
 */
export async function marketTagsFor(
  symbols: string[],
  now = Date.now(),
  known?: ReadonlyMap<string, ContextQuote>,
): Promise<Record<string, string>> {
  const unique = [...new Set(symbols.map((s) => s.toUpperCase()))];
  if (unique.length === 0) return {};
  const missing = known ? unique.filter((s) => !known.has(s)) : unique;
  const [fetched, etf] = await Promise.all([
    missing.length
      ? getQuotesBatch(missing, { fetchBenchmark: false }).catch(() => new Map<string, ContextQuote>())
      : Promise.resolve(new Map<string, ContextQuote>()),
    getStoaEtf().catch(() => null),
  ]);
  const inEtf = new Set((etf?.holdings ?? []).filter((h) => !h.benchmark).map((h) => h.ticker.toUpperCase()));
  const tags: Record<string, string> = {};
  for (const sym of unique) {
    const tag = contextTag(known?.get(sym) ?? fetched.get(sym), inEtf.has(sym), now);
    if (tag) tags[sym] = tag;
  }
  return tags;
}
