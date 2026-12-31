/**
 * What plays when a post on Today is tapped: the tapped one, the clips after
 * it in the feed, then the clips before it, so every clip is in the queue
 * wherever the reader started. A post from outside the feed is followed by
 * all of them.
 */
export function watchQueue<T extends { reportId: string }>(
  items: T[],
  tapped: string,
  watchable: (item: T) => boolean,
  max: number,
): string[] {
  const from = items.findIndex((it) => it.reportId === tapped);
  const around = [...items.slice(from + 1), ...items.slice(0, Math.max(0, from))];
  const ids = around.filter((it) => it.reportId !== tapped && watchable(it)).map((it) => it.reportId);
  return [tapped, ...ids].slice(0, max);
}

/**
 * The queue played over again, for a list that never ends. Only clips come
 * round again: a written piece that was tapped is shown once, unless there is
 * nothing else to show.
 */
export function nextRound<T extends { clipId: string | null; watchGated?: boolean }>(queue: T[]): T[] {
  const clips = queue.filter((p) => p.clipId || p.watchGated);
  return clips.length ? clips : queue;
}
