"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";
import { FeedCard, feedCardKind } from "@/components/today/feed-card";
import { CreatorsBlock, MIN_TILES, SectorsBlock, TickersBlock, TrendingBlock } from "@/components/today/today-blocks";
import { buttonClass } from "@/components/ui/button";
import { layoutMasonry, type MasonryInput } from "@/lib/today/masonry";
import { cn } from "@/lib/design/cn";
import { TodayWatch, TodayWatchProvider } from "@/components/today/today-watch";
import { loadTodayWatch } from "@/app/actions/today";
import { postFeedComment } from "@/app/actions/feed";
import type { FeedPublication } from "@/lib/feed/types";
import type { TodayBlocks, TodayItem } from "@/lib/today/types";

/** The most clips a tap queues: the one tapped and what follows it in the feed. */
const WATCH_QUEUE = 24;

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
 * The suggestion blocks sit between the posts, each after a set number of
 * posts, three columns wide on a desktop with one column of posts running
 * beside it, and full width below that. A block that has nothing to show
 * (fewer than four tiles, or a streamed block that came back empty) measures
 * nothing and takes no place. Picking a sector narrows the posts to it and
 * puts the other blocks away until the reader shows everything again.
 *
 * Posts rise in as they scroll into view through the scroll-driven reveal
 * (`.today-reveal`, docs/MOTION.md law 11): the motion is the scroll position
 * itself, so nothing waits on a timer, nothing re-plays, and reduced motion
 * shows everything at once.
 */
type Entry = { key: string; post: TodayItem } | { key: string; block: ReactNode };

/** Where each block sits: after this many posts. */
const SLOTS: [string, number][] = [
  ["creators", 6],
  ["sectors", 14],
  ["faces", 20],
  ["trending", 26],
  ["tickers", 34],
  ["news", 42],
];

export function TodayFeed({
  items: allItems,
  moves,
  tickerTags = {},
  blocks,
  signedIn,
  faces,
  news,
  watchFixture,
}: {
  items: TodayItem[];
  moves: Record<string, number>;
  /** One market-context tag per ticker, shown beside the post's ticker. */
  tickerTags?: Record<string, string>;
  blocks: TodayBlocks;
  signedIn: boolean;
  /** The faces of the people posting, drawn as a block. */
  faces?: ReactNode;
  /** Market news, streamed, drawn as a block. */
  news?: ReactNode;
  /** Dev only: the publications a tap opens, so the overlay runs without a database. */
  watchFixture?: Record<string, FeedPublication>;
}) {
  const [watch, setWatch] = useState<string[] | null>(null);
  const portalReady = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const openWatch = useCallback(
    (reportId: string) => {
      const playable = (it: TodayItem) => Boolean(it.thumb && !it.thumb.processing);
      const from = allItems.findIndex((it) => it.reportId === reportId);
      const after = (from >= 0 ? allItems.slice(from + 1) : allItems).filter(
        (it) => playable(it) && it.reportId !== reportId,
      );
      setWatch([reportId, ...after.map((it) => it.reportId)].slice(0, WATCH_QUEUE));
    },
    [allItems],
  );
  const closeWatch = useCallback(() => setWatch(null), []);
  const postsById = useMemo(
    () => Object.fromEntries([...allItems, ...blocks.trending].map((it) => [it.reportId, it] as const)),
    [allItems, blocks.trending],
  );
  const loadWatch = useCallback(
    (ids: string[]) =>
      watchFixture
        ? Promise.resolve(ids.map((id) => watchFixture[id]).filter((p): p is FeedPublication => Boolean(p)))
        : loadTodayWatch(ids),
    [watchFixture],
  );
  const [sector, setSector] = useState<string | null>(null);
  const items = useMemo(() => (sector ? allItems.filter((it) => it.sector === sector) : allItems), [allItems, sector]);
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
          if (h >= 0 && (prev[key] == null || Math.abs(prev[key] - h) > 2)) {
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

  const refFor = useCallback(
    (key: string) => (el: HTMLElement | null) => {
      const prev = nodes.current.get(key);
      if (prev && prev !== el) observer.current?.unobserve(prev);
      if (el) {
        nodes.current.set(key, el);
        observer.current?.observe(el);
      } else nodes.current.delete(key);
    },
    [],
  );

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

  const sectors = blocks.sectors ?? [];
  const sectorsBlock = <SectorsBlock tiles={sectors} picked={sector} onPick={setSector} />;
  const entries = useMemo<Entry[]>(() => {
    const posts: Entry[] = items.map((it) => ({ key: it.reportId, post: it }));
    if (sector) return [{ key: "b:sectors", block: sectorsBlock }, ...posts];
    const nodes: Record<string, ReactNode> = {
      creators:
        (blocks.creators ?? []).length >= MIN_TILES ? <CreatorsBlock rows={blocks.creators} signedIn={signedIn} /> : null,
      sectors: sectors.length >= MIN_TILES ? sectorsBlock : null,
      faces: faces ?? null,
      trending: (blocks.trending ?? []).length >= MIN_TILES ? <TrendingBlock items={blocks.trending} /> : null,
      tickers: (blocks.tickers ?? []).length >= MIN_TILES ? <TickersBlock rows={blocks.tickers} /> : null,
      news: news ?? null,
    };
    const out: Entry[] = [];
    let at = 0;
    for (const [name, after] of SLOTS) {
      if (!nodes[name]) continue;
      const until = Math.min(after, posts.length);
      out.push(...posts.slice(at, until));
      at = Math.max(at, until);
      out.push({ key: `b:${name}`, block: nodes[name] });
    }
    out.push(...posts.slice(at));
    return out;
    // sectorsBlock is rebuilt every render; its inputs are listed instead.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, sector, blocks, signedIn, faces, news]);

  const ready = width > 0 && entries.every((e) => heights[e.key] != null);
  const layout = useMemo(() => {
    if (!width) return null;
    const input: MasonryInput[] = [];
    for (const e of entries) {
      if ("post" in e) {
        input.push({
          key: e.key,
          span: wideKeys.has(e.key) ? 2 : 1,
          height: heights[e.key] ?? 320,
          stretch: e.post.thumb ? 3 : 1,
        });
      } else if (heights[e.key]) {
        input.push({ key: e.key, span: 3, height: heights[e.key] });
      }
    }
    return layoutMasonry(input, width, GAP);
  }, [entries, heights, width, wideKeys]);

  const placed = useMemo(() => new Map(layout?.items.map((p) => [p.key, p]) ?? []), [layout]);
  useIsoLayoutEffect(() => {
    applied.current = Object.fromEntries([...placed].map(([k, p]) => [k, p.extra]));
  }, [placed]);

  return (
    <TodayWatchProvider value={openWatch}>
      <div>
        <div
          ref={gridRef}
          className={cn("relative", !layout && "columns-1 gap-[18px] sm:columns-2 lg:columns-3 xl:columns-4")}
          style={layout ? { height: layout.height } : undefined}
        >
          {entries.map((e, i) => {
            const p = placed.get(e.key);
            const h = heights[e.key] ?? 0;
            if (!("post" in e)) {
              return (
                <div
                  key={e.key}
                  ref={refFor(e.key)}
                  data-k={e.key}
                  className={cn(
                    p
                      ? "absolute"
                      : layout
                        ? "invisible absolute left-0 right-0"
                        : "mb-[18px] break-inside-avoid [column-span:all]",
                    p && !ready && "invisible",
                  )}
                  style={p ? { width: p.width, left: p.x, top: p.y } : undefined}
                >
                  <div className="today-reveal">{e.block}</div>
                </div>
              );
            }
            const it = e.post;
            return (
              <div
                key={e.key}
                ref={refFor(e.key)}
                data-k={e.key}
                className={cn(p ? "absolute" : "mb-[18px] break-inside-avoid", p && !ready && "invisible")}
                style={p ? { width: p.width, left: p.x, top: p.y } : undefined}
              >
                <div style={p && p.extra > 0 ? { height: h + p.extra } : undefined} className="today-reveal h-full">
                  <FeedCard
                    item={it}
                    move={it.ticker ? (moves[it.ticker.toUpperCase()] ?? null) : null}
                    context={it.ticker ? (tickerTags[it.ticker.toUpperCase()] ?? null) : null}
                    stretch={p?.extra ?? 0}
                    eager={i < 4}
                    index={i}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {sector ? (
          <div className="mt-10 flex flex-col items-center gap-3 text-center">
            <p className="t-meta">
              {items.length ? `That is everything in ${sector} today.` : `Nothing in ${sector} in your feed yet.`}
            </p>
            <button type="button" onClick={() => setSector(null)} className={buttonClass("ink", "md")}>
              <X size={14} aria-hidden />
              Show everything
            </button>
          </div>
        ) : items.length ? (
          <div className="mt-14 flex flex-col items-center gap-2 text-center">
            <span className="flex h-9 w-9 items-center justify-center rounded-avatar border border-border-strong">
              <Check size={18} aria-hidden />
            </span>
            <p className="text-body font-semibold text-text">You&rsquo;re all caught up</p>
            <p className="t-meta">That is everything for now.</p>
          </div>
        ) : null}
      </div>
      {portalReady && watch
        ? createPortal(
            <TodayWatch
              queue={watch}
              load={loadWatch}
              canAct={signedIn}
              onPost={signedIn && !watchFixture ? postFeedComment : undefined}
              onClose={closeWatch}
            posts={postsById}
            />,
            document.body,
          )
        : null}
    </TodayWatchProvider>
  );
}
