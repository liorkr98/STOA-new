/**
 * Today's video-first mix.
 *
 * Video is Stoa's main content, so the feed gives watchable posts two places
 * for every one it gives written posts (Bar, 2026-12-31). This is a share of
 * the places and not a multiplier on the score: the ranking score is zero for
 * anything older than two weeks, and a multiplier on zero favours nothing,
 * which left the feed ordered by date and mostly written.
 *
 * Each kind keeps its own ranking, so the strongest written post still takes
 * the first written place. When one kind runs out the other fills the rest.
 */

/** Watchable posts shown before each written one. Raise it for more video. */
export const VIDEOS_PER_WRITTEN = 2;

/** Reorders `ranked` into the mix, keeping each kind's own order. */
export function mixVideoFirst<T>(ranked: readonly T[], isVideo: (item: T) => boolean): T[] {
  const videos = ranked.filter(isVideo);
  const written = ranked.filter((item) => !isVideo(item));
  const out: T[] = [];
  let v = 0;
  let w = 0;
  while (v < videos.length || w < written.length) {
    out.push(...videos.slice(v, v + VIDEOS_PER_WRITTEN));
    v += VIDEOS_PER_WRITTEN;
    if (w < written.length) out.push(written[w++]);
  }
  return out;
}
