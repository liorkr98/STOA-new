import "server-only";

import { unstable_cache } from "next/cache";
import { cached } from "@/lib/market/cache";

/**
 * Cross-request cache for public, JSON-serializable payloads.
 *
 * L1 is the in-process map (warm instance). L2 is Next's data cache, which is
 * what actually helps on Vercel: a second visitor to Markets should not wait
 * on Singapore round trips and Yahoo just because they hit a different isolate.
 */
export function cachedPage<T>(
  key: string,
  revalidateSeconds: number,
  fn: () => Promise<T>,
  tags?: string[],
): Promise<T> {
  const run = () =>
    unstable_cache(fn, [key], { revalidate: revalidateSeconds, tags })();
  // Tagged entries skip the in-process map so updateTag can show a write immediately.
  if (tags?.length) return run();
  const ttlMs = revalidateSeconds * 1000;
  return cached(`page:${key}`, ttlMs, run);
}
