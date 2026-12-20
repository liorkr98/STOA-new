"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Check } from "lucide-react";
import { FeedCard, feedCardKind } from "@/components/today/feed-card";
import { layoutMasonry, type MasonryInput } from "@/lib/today/masonry";
import { cn } from "@/lib/design/cn";
import type { TodayItem } from "@/lib/today/types";

const GAP = 18;
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Today's feed: one masonry of posts under the Stoa ETF, uneven heights, every
 * gap the same size.
 *
 * Before the page runs in the browser the posts are drawn as plain columns, so
 * the server render is complete and readable. Once the feed knows its width it
 * measures each card and places them with `layoutMasonry`; a card that has to
 * grow so a gap stays even is told how much (`stretch`).
 *
 * Posts rise in as they scroll into view through the scroll-driven reveal
 * (`.today-reveal`, docs/MOTION.md law 11): the motion is the scroll position
 * itself, so nothing waits on a timer, nothing re-plays, and reduced motion
 * shows everything at once.
 */
export function TodayFeed({ items, moves }: { items: TodayItem[]; moves: Record<string, number> }) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [heights, setHeights] = useState<Record<string, number>>({});
  const applied = useRef<Record<string, number>>({});
  const nodes = useRef(new Map<string, HTMLElement>());
  const observer = useRef<ResizeObserver | null>(null);

  useIsoLayoutEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const measure = () => setWidth(Math.round(el.clientWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const ro = new ResizeObserver((entries) => {
      setHeights((prev) => {
        let next: Record<string, number> | null = null;
        for (const e of entries) {
          const key = (e.target as HTMLElement).dataset.k;
          if (!key) continue;
          const h = Math.round((e.target as HTMLElement).offsetHeight) - (applied.current[key] ?? 0);
          if (h > 0 && Math.abs((prev[key] ?? 0) - h) > 2) {
            next ??= { ...prev };
            next[key] = h;
          }
        }
        return next ?? prev;
      });
    });
    observer.current = ro;
    nodes.current.forEach((n) => ro.observe(n));
    return () => ro.disconnect();
  }, []);

  const refFor = useCallback((key: string) => (el: HTMLElement | null) => {
    const prev = nodes.current.get(key);
    if (prev && prev !== el) observer.current?.unobserve(prev);
    if (el) {
      nodes.current.set(key, el);
      observer.current?.observe(el);
    } else nodes.current.delete(key);
  }, []);

  const wideKeys = useMemo(() => {
    const wide = new Set<string>();
    let since = 99;
    items.forEach((it) => {
      since++;
      if (feedCardKind(it) === "headline" && since >= 6) {
        wide.add(it.reportId);
        since = 0;
      }
    });
    return wide;
  }, [items]);

  const ready = width > 0 && items.every((it) => heights[it.reportId] != null);
  const layout = useMemo(() => {
    if (!width) return null;
    const input: MasonryInput[] = items.map((it) => ({
      key: it.reportId,
      span: wideKeys.has(it.reportId) ? 2 : 1,
      height: heights[it.reportId] ?? 320,
      stretch: it.thumb ? 3 : 1,
    }));
    return layoutMasonry(input, width, GAP);
  }, [items, heights, width, wideKeys]);

  const placed = useMemo(() => new Map(layout?.items.map((p) => [p.key, p]) ?? []), [layout]);
  useIsoLayoutEffect(() => {
    applied.current = Object.fromEntries([...placed].map(([k, p]) => [k, p.extra]));
  }, [placed]);

  return (
    <div>
      <div
        ref={gridRef}
        className={cn("relative", !layout && "columns-1 gap-[18px] sm:columns-2 lg:columns-3 xl:columns-4")}
        style={layout ? { height: layout.height } : undefined}
      >
        {items.map((it, i) => {
          const p = placed.get(it.reportId);
          return (
            <div
              key={it.reportId}
              ref={refFor(it.reportId)}
              data-k={it.reportId}
              className={cn(p ? "absolute" : "mb-[18px] break-inside-avoid", p && !ready && "invisible")}
              style={p ? { width: p.width, left: p.x, top: p.y } : undefined}
            >
              <div style={p && p.extra > 0 ? { height: (heights[it.reportId] ?? 0) + p.extra } : undefined} className="today-reveal h-full">
                <FeedCard
                  item={it}
                  move={it.ticker ? moves[it.ticker.toUpperCase()] ?? null : null}
                  stretch={p?.extra ?? 0}
                  eager={i < 4}
                />
              </div>
            </div>
          );
        })}
      </div>

      {items.length ? (
        <div className="mt-14 flex flex-col items-center gap-2 text-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-avatar border border-border-strong">
            <Check size={18} aria-hidden />
          </span>
          <p className="text-body font-semibold text-text">You&rsquo;re all caught up</p>
          <p className="t-meta">That is everything for now.</p>
        </div>
      ) : null}
    </div>
  );
}
