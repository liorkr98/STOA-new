"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, X } from "lucide-react";
import { toast } from "sonner";
import { followAnalyst } from "@/app/actions/social";
import { FeedSurface } from "@/components/feed/feed-surface";
import { Avatar } from "@/components/ui/avatar";
import { StanceChip, TickerChip } from "@/components/ui/chip";
import { sinceLabel, durationLabel } from "@/lib/today/format";
import { nextRound } from "@/lib/today/watch-queue";
import { cn } from "@/lib/design/cn";
import type { FeedComment, FeedPublication } from "@/lib/feed/types";
import type { TodayItem } from "@/lib/today/types";

/**
 * Tapping a video on Today. Today is never left: the clip opens over it, and
 * closing puts the reader back exactly where they were.
 *
 * On a desktop it plays in an overlay with the words beside it: the analyst
 * and Follow, the title and deck, the ticker and stance, and what plays next.
 * A free thesis adds its opening; paid or members-only work the reader has
 * not joined shows its headline only and a coral Join to read.
 * Up and down (arrow keys, wheel) move through the queue.
 *
 * On a phone it becomes a temporary Feed that starts at the tapped clip:
 * scrolling down carries on through the rest of Today's clips, and pulling
 * down past the first one returns to Today.
 *
 * It never runs out: once every clip has played the queue comes round again,
 * so nothing but the reader closes it.
 *
 * Closing is the X, Escape, the browser's Back (opening pushes one history
 * entry), or on a phone a pull down from the first clip. Sound always starts off.
 */

/** A downward pull from the first clip longer than this closes. */
const PULL_CLOSE = 96;

type Opener = (reportId: string) => void;
const WatchContext = createContext<Opener | null>(null);

export const TodayWatchProvider = WatchContext.Provider;

/** The opener, when the card sits inside Today's feed; null elsewhere, so links behave as links. */
export function useTodayWatch(): Opener | null {
  return useContext(WatchContext);
}

/** A plain click opens the overlay; a click meant for a new tab or window stays a link. */
export function openOnPlainClick(open: Opener | null, reportId: string) {
  return (e: React.MouseEvent) => {
    if (!open || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    open(reportId);
  };
}

export function TodayWatch({
  queue,
  load,
  canAct,
  onPost,
  onClose,
  posts,
}: {
  /** The tapped publication first, then every other clip in the feed. */
  queue: string[];
  /** Today's own record of each post: its thesis opening and whether it is locked. */
  posts?: Record<string, TodayItem>;
  load: (ids: string[]) => Promise<FeedPublication[]>;
  canAct: boolean;
  onPost?: (reportId: string, text: string, parentId: string | null) => Promise<FeedComment | null>;
  onClose: () => void;
}) {
  /** Each clip once, then the same clips again for as long as the reader scrolls. */
  const [pubs, setPubs] = useState<FeedPublication[] | null>(null);
  const [round, setRound] = useState<FeedPublication[]>([]);
  const [active, setActive] = useState(0);
  const [start, setStart] = useState(0);
  /** Remounts the player on every pick from Up next, the same one twice included. */
  const [jumps, setJumps] = useState(0);
  const [pull, setPull] = useState(0);
  const [sessionId] = useState(() => crypto.randomUUID());
  const rootRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let live = true;
    load(queue)
      .then((p) => {
        if (!live) return;
        setPubs(p);
        setRound(nextRound(p));
      })
      .catch(() => live && setPubs([]));
    return () => {
      live = false;
    };
  }, [load, queue]);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!window.history.state?.stoaWatch) {
      window.history.pushState({ ...window.history.state, stoaWatch: true }, "");
    }
    const onPop = () => onCloseRef.current();
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const requestClose = useCallback(() => {
    if (window.history.state?.stoaWatch) window.history.back();
    else onCloseRef.current();
  }, []);

  useEffect(() => {
    rootRef.current?.focus({ preventScroll: true });
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // A pull down from the first clip, already at the top, returns to Today.
  const touch = useRef<{ y: number; x: number; atTop: boolean } | null>(null);
  const scroller = () => bodyRef.current?.querySelector<HTMLElement>(".snap-y");
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (!t || e.touches.length > 1) return;
    touch.current = {
      x: t.clientX,
      y: t.clientY,
      atTop: (scroller()?.scrollTop ?? 0) <= 2,
    };
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const s = touch.current;
    const t = e.touches[0];
    if (!s || !t || !s.atTop) return;
    const dy = t.clientY - s.y;
    const dx = t.clientX - s.x;
    setPull(dy > 12 && dy > Math.abs(dx) * 1.4 ? dy : 0);
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current;
    const t = e.changedTouches[0];
    touch.current = null;
    setPull(0);
    if (!s || !t || !s.atTop) return;
    const dy = t.clientY - s.y;
    if (dy > PULL_CLOSE && dy > Math.abs(t.clientX - s.x) * 1.4) requestClose();
  };

  const playOn = useCallback(() => setPubs((p) => (p ? [...p, ...round] : p)), [round]);

  const jump = (i: number) => {
    setStart(i);
    setJumps((n) => n + 1);
    setActive(i);
  };

  const current = pubs?.[active] ?? null;
  const post = current ? posts?.[current.id] : undefined;
  const locked = Boolean(post?.locked);
  const upNextCount = Math.min(3, round.filter((p) => p.id !== current?.id).length);
  const upNext = pubs
    ? pubs.slice(active + 1, active + 1 + upNextCount).map((p, k) => ({ p, i: active + 1 + k }))
    : [];

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={current ? `${current.headline}, playing over Today` : "Playing over Today"}
      className="stories-overlay fixed inset-0 z-[70] flex flex-col outline-none bg-bg md:bg-[color-mix(in_srgb,var(--ink)_55%,transparent)]"
      style={
        pull > 0
          ? {
              transform: `translateY(${pull * 0.6}px)`,
              opacity: Math.max(0.55, 1 - pull / 600),
            }
          : undefined
      }
    >
      <header className="stories-head flex-none px-3 pt-[max(0.5rem,var(--safe-top))] md:hidden">
        <div className="mx-auto flex h-full w-full max-w-[420px] items-center gap-2.5">
          <button
            type="button"
            onClick={requestClose}
            aria-label="Back to Today"
            className="focus-ring flex h-9 flex-none items-center gap-1.5 rounded-full border border-border bg-surface pl-2.5 pr-3.5 text-ticker font-semibold text-text"
          >
            <ArrowLeft size={16} strokeWidth={1.8} aria-hidden />
            Today
          </button>
          <p className="min-w-0 flex-1 truncate text-right text-ticker text-text-mute">
            {pubs?.length && active === 0 ? "Pull down to go back" : ""}
          </p>
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 md:items-center md:justify-center md:p-8">
        <div className="flex min-h-0 w-full flex-1 md:h-full md:max-h-[860px] md:max-w-[1040px] md:flex-none md:overflow-hidden md:rounded-panel md:bg-bg md:shadow-xl">
          <div
            ref={bodyRef}
            className="today-watch-stage relative min-h-0 flex-1 md:w-[440px] md:flex-none"
            onTouchStart={onTouchStart}
            onTouchMove={onTouchMove}
            onTouchEnd={onTouchEnd}
            onTouchCancel={() => {
              touch.current = null;
              setPull(0);
            }}
          >
            {pubs === null ? (
              <WatchNote>Loading the clip.</WatchNote>
            ) : pubs.length === 0 ? (
              <WatchNote>This clip is not available right now.</WatchNote>
            ) : (
              <FeedSurface
                key={jumps}
                publications={pubs}
                startIndex={start}
                canAct={canAct}
                onPost={onPost}
                sessionId={sessionId}
                embedded
                onBack={requestClose}
                backButton={false}
                snapClass="feed-snap-watch"
                sideways="cards"
                rememberSound={false}
                surface="today"
                signInNext="/home"
                onActiveChange={setActive}
                onNearEnd={playOn}
              />
            )}
          </div>

          {current ? (
            <aside
              className="hidden min-w-0 flex-1 flex-col overflow-y-auto border-l border-border bg-surface p-7 md:flex"
              aria-label="About this clip"
            >
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={requestClose}
                  aria-label="Close and return to Today"
                  className="focus-ring flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface text-text"
                >
                  <X size={18} strokeWidth={1.6} />
                </button>
              </div>
              <AnalystRow pub={current} canAct={canAct} />
              <p className="t-meta mt-5">
                {[
                  labelFor(current),
                  sinceLabel(current.publishedAt),
                  current.durationSeconds ? durationLabel(current.durationSeconds) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
              <h2 className="t-headline mt-1.5 text-text">{current.headline}</h2>
              {locked ? (
                <>
                  <span aria-hidden className="today-locked-lines mt-4">
                    <span />
                    <span />
                    <span />
                  </span>
                  <p className="t-meta mt-3">For members of {current.analyst.displayName.split(/\s+/)[0]}.</p>
                  <Link
                    href={`/report/${current.id}`}
                    className="today-pill today-pill--coral focus-ring mt-3 self-start"
                  >
                    {post?.access === "paid" && post.price != null ? `Join to read · $${post.price}` : "Join to read"}
                  </Link>
                </>
              ) : (
                <>
                  {current.deck ? <p className="mt-3 text-body text-text-mute">{current.deck}</p> : null}
                  {post?.excerpt ? (
                    <p className="user-copy mt-4 whitespace-pre-line text-body text-text">{post.excerpt}</p>
                  ) : null}
                </>
              )}
              {current.ticker ? (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <TickerChip ticker={current.ticker} href={`/markets/${encodeURIComponent(current.ticker)}`} />
                  {current.direction ? <StanceChip direction={current.direction} /> : null}
                </div>
              ) : null}
              {locked ? null : (
                <Link
                  href={`/report/${current.id}`}
                  className="focus-ring mt-5 self-start rounded-chip text-body font-semibold text-text underline underline-offset-4"
                >
                  {post?.excerpt
                    ? `Read the whole thesis${post.readMinutes ? ` · ${post.readMinutes} min` : ""}`
                    : "Open the full page"}
                </Link>
              )}

              {upNext.length ? (
                <div className="mt-auto pt-8">
                  <p className="text-body font-semibold text-text">Up next</p>
                  <ul className="mt-2 flex flex-col gap-1">
                    {upNext.map(({ p, i }) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => jump(i)}
                          className="focus-ring flex w-full items-center gap-3 rounded-inner p-2 text-left hover:bg-surface-2"
                        >
                          <Avatar src={p.analyst.avatarUrl} name={p.analyst.displayName} size={28} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-ticker font-semibold text-text">{p.headline}</span>
                            <span className="t-meta block truncate">{p.analyst.displayName}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="t-meta mt-3">Arrow keys move through the clips. Escape returns to Today.</p>
                </div>
              ) : null}
            </aside>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function labelFor(p: FeedPublication): string {
  if (p.typeLabel === "THESIS") return p.clipId || p.durationSeconds ? "Thesis with video" : "Thesis";
  if (p.typeLabel === "BRIEF") return "Brief";
  return "Video";
}

function AnalystRow({ pub, canAct }: { pub: FeedPublication; canAct: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [mine, setMine] = useState<{ id: string; on: boolean } | null>(null);
  const following = mine?.id === pub.analyst.id ? mine.on : Boolean(pub.followingAnalyst);

  const follow = () => {
    if (!canAct) {
      router.push("/sign-in?next=/home");
      return;
    }
    setMine({ id: pub.analyst.id, on: true });
    start(async () => {
      try {
        const res = await followAnalyst(pub.analyst.id);
        if ("error" in res) throw new Error(res.error);
      } catch (e) {
        setMine(null);
        toast.error(e instanceof Error ? e.message : "That follow did not stick. Try again.");
      }
    });
  };

  return (
    <div className="mt-2 flex items-center gap-3">
      <Link
        href={`/analyst/${pub.analyst.handle}`}
        className="focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-inner"
      >
        <Avatar src={pub.analyst.avatarUrl} name={pub.analyst.displayName} size={40} />
        <span className="truncate text-body font-semibold text-text">{pub.analyst.displayName}</span>
      </Link>
      {following ? (
        <span className="today-pill shrink-0">Following</span>
      ) : (
        <button
          type="button"
          onClick={follow}
          disabled={pending}
          aria-label={`Follow ${pub.analyst.displayName}`}
          className="today-pill today-pill--coral focus-ring shrink-0"
        >
          Follow
        </button>
      )}
    </div>
  );
}

function WatchNote({ children }: { children: React.ReactNode }) {
  return (
    <div className={cn("feed-snap-watch flex items-center justify-center px-6 text-center")}>
      <p className="text-body text-text-mute">{children}</p>
    </div>
  );
}
