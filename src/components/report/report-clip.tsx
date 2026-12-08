"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Play, Volume2, VolumeX, X } from "lucide-react";
import { ClipThumb } from "@/components/ui/clip-thumb";
import { NativeClip } from "@/components/video/native-clip";
import { OverlayLayer } from "@/components/video/overlay-layer";
import { ScrubBar } from "@/components/video/scrub-bar";
import { isPlayableVideoUrl } from "@/lib/video/direct";
import type { StoredVideoEdit } from "@/lib/compose/overlays";
import { trackEngagement } from "@/lib/engagement/track-client";
import { trackVideoEvent } from "@/lib/video/track-client";
import { cn } from "@/lib/design/cn";
import { setPlayhead } from "@/lib/video/playhead";

/**
 * The analyst's clip on their report, beside the writing rather than above it.
 *
 * Deliberately not the Feed. The Feed is a reader you fall into and its clips
 * autoplay as they arrive; a report is a page someone chose to open, so this
 * shows the poster frame and waits. Pressing play mounts the player in the same
 * frame rather than routing anywhere: the reader asked to watch this argument,
 * on the page where the argument is made.
 *
 * The player only mounts on that press, which is also why it can carry
 * `autoplay`: by then there has been a user gesture, so no browser blocks it,
 * and nothing is downloaded for a reader who only wanted to read.
 *
 * On desktop the report page makes this the second column and sticks it, so it
 * holds still while the text scrolls past. On a phone there is no second column,
 * so it leads the page and then docks: once it is playing and the reader has
 * scrolled it out of sight, it shrinks to a corner and keeps going.
 *
 * The clip plays in our own element under Stoa's own chrome: a tap pauses
 * and resumes, the mute sits top-right, and a scrub bar runs along the
 * bottom edge, the same bar as the Feed's. When the publication carries a
 * stored edit, the overlays are drawn over it in time with playback
 * (OverlayLayer, the same renderer as Compose's faithful preview). Bunny's
 * iframe stays as the fallback for a stream the browser cannot play; it
 * cannot carry overlays or our bar, since nothing outside it knows the
 * playhead.
 */

/** Below this the page is one column and the docked player applies. */
const TWO_COLUMN = "(min-width: 1024px)";

export function ReportClip({
  reportId,
  clipId,
  embedUrl,
  playbackUrl,
  thumbnailUrl,
  analystId,
  durationSeconds,
  analystName,
  edit = null,
  ticker,
}: {
  reportId: string;
  clipId?: string | null;
  embedUrl: string | null;
  playbackUrl?: string | null;
  thumbnailUrl: string | null;
  analystId: string | null;
  durationSeconds: number;
  analystName: string;
  /** The stored Compose edit: overlays drawn by the player. Null plays the clip bare. */
  edit?: StoredVideoEdit | null;
  ticker?: string | null;
}) {
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const seekRef = useRef<((ratio: number) => void) | null>(null);
  const [scrolledAway, setScrolledAway] = useState(false);
  const [time, setTime] = useState(0);
  // A stream the browser refused: fall back to Bunny's own player.
  const [unplayable, setUnplayable] = useState(false);
  const onUnplayable = useCallback(() => setUnplayable(true), []);
  const native = !unplayable && isPlayableVideoUrl(playbackUrl) && Boolean(playbackUrl);
  const slotRef = useRef<HTMLDivElement>(null);
  // The slot holds this height once the player leaves it, so the page does not
  // jump. Measured in the observer callback, at the moment docking is decided
  // and while the clip is still in flow.
  const [slotHeight, setSlotHeight] = useState(0);

  // Derived rather than reset in an effect, so stopping the video un-docks it
  // without a second render pass just to undo a flag.
  const docked = playing && scrolledAway;

  // The kept region, when Compose trimmed the clip: what plays, and the length shown.
  const trimStart = edit && edit.trimStart > 0 ? edit.trimStart : 0;
  const trimEnd = edit && edit.trimEnd > trimStart && edit.trimEnd < (edit.durationSeconds || durationSeconds) ? edit.trimEnd : null;
  const shownSeconds = trimEnd != null ? trimEnd - trimStart : trimStart > 0 && durationSeconds > 0 ? durationSeconds - trimStart : durationSeconds;
  const duration =
    shownSeconds > 0
      ? `${Math.floor(shownSeconds / 60)}:${String(Math.round(shownSeconds % 60)).padStart(2, "0")}`
      : null;

  // The playhead, for the page's cart taps (src/lib/video/playhead.ts), and
  // the overlays' clock when the clip carries an edit.
  const onClipTime = useCallback(
    (t: number) => {
      setPlayhead(reportId, Math.max(0, t - trimStart));
      if (edit) setTime(t);
    },
    [reportId, trimStart, edit],
  );

  const start = () => {
    setPlaying(true);
    setPaused(false);
    setProgress(0);
    trackEngagement({ reportId, kind: "play", surface: "report" });
    if (clipId) {
      trackVideoEvent(clipId, {
        watchedSeconds: 0,
        videoLengthSeconds: shownSeconds || durationSeconds,
        surface: "report",
      });
    }
  };

  /**
   * Dock once the clip is playing and has been scrolled away from, and only
   * where the page is a single column: on desktop it is already sticky beside
   * the text and has not gone anywhere.
   *
   * The player is never re-parented. Moving an iframe in the DOM reloads it,
   * which would restart the video the moment it docked, so the same element
   * simply changes position and the slot holds its measured height so the page
   * does not jump.
   */
  useEffect(() => {
    if (!playing) return;
    const el = slotRef.current;
    if (!el) return;

    const twoColumn = window.matchMedia(TWO_COLUMN);
    const io = new IntersectionObserver(
      ([entry]) => {
        const away = !twoColumn.matches && !entry.isIntersecting;
        // Still in flow at this point, so this is the natural height.
        if (away) setSlotHeight(el.offsetHeight);
        setScrolledAway(away);
      },
      { threshold: 0 },
    );
    io.observe(el);

    const onWidthChange = () => {
      if (twoColumn.matches) setScrolledAway(false);
    };
    twoColumn.addEventListener("change", onWidthChange);
    return () => {
      io.disconnect();
      twoColumn.removeEventListener("change", onWidthChange);
    };
  }, [playing]);

  const returnToArticle = useCallback(() => {
    slotRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  return (
    <figure className="lg:mt-0">
      <div ref={slotRef} style={docked && slotHeight ? { height: slotHeight } : undefined}>
        <div
          className={cn(
            docked
              ? "fixed z-40 w-[132px] overflow-hidden rounded-panel border border-border shadow-[var(--shadow-card)] bottom-[max(1rem,var(--safe-bottom))] right-[max(1rem,var(--safe-right))]"
              : // In the column it hugs the player, so a portrait clip does not
                // sit in a band of its own letterboxing. Only there: below `lg`
                // the clip fills the width, and `w-fit` against a `w-full`
                // child collapses the box to nothing.
                "flex justify-center overflow-hidden rounded-panel lg:mx-auto lg:w-fit",
            "bg-black",
          )}
        >
          <div
            className={cn(
              "relative aspect-[9/16]",
              docked
                ? "w-full"
                : // On a phone the frame is sized from the height left under
                  // the nav, above the tab pill and below the page's own top
                  // (about 22rem of headline, standfirst and byline), so its bottom edge,
                  // where the scrub bar sits, is reachable without scrolling.
                  // Never shorter than 24rem, though: on a short phone the
                  // video matters more than the control, and the bar is then
                  // a small scroll away.
                  "mx-auto h-[max(min(calc(100dvh-var(--nav-h)-var(--tab-h)-22rem),32rem),24rem)] w-auto max-w-full sm:h-[min(60vh,520px)] lg:h-[min(50vh,440px)]",
            )}
          >
            {playing && native && playbackUrl ? (
              <>
                <NativeClip
                  src={playbackUrl}
                  poster={thumbnailUrl}
                  muted={muted}
                  paused={paused}
                  title={`${analystName} on this publication`}
                  onTime={onClipTime}
                  onProgress={setProgress}
                  seekRef={seekRef}
                  onUnplayable={onUnplayable}
                  trimStart={trimStart}
                  trimEnd={trimEnd}
                />
                {edit ? (
                  <OverlayLayer overlays={edit.overlays} cards={edit.cards} time={time} ticker={ticker ?? undefined} sealLocked className="z-[1]" />
                ) : null}
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  aria-label={paused ? "Play" : "Pause"}
                  className="absolute inset-0 z-[2] flex h-full w-full cursor-default items-center justify-center"
                >
                  {paused ? (
                    <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--paper)_92%,transparent)] text-[var(--ink)]">
                      <Play size={22} fill="currentColor" strokeWidth={0} className="ml-0.5" />
                    </span>
                  ) : null}
                </button>
                {docked ? null : (
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? "Unmute" : "Mute"}
                    className="focus-ring absolute right-2 top-2 z-[3] flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/40 text-white hover:bg-black/60"
                  >
                    {muted ? <VolumeX size={14} strokeWidth={1.6} /> : <Volume2 size={14} strokeWidth={1.6} />}
                  </button>
                )}
                <ScrubBar
                  progress={progress}
                  hit={docked ? 16 : 24}
                  onSeek={(ratio) => {
                    seekRef.current?.(ratio);
                    setProgress(ratio);
                  }}
                  className="z-[3]"
                />
              </>
            ) : playing && embedUrl ? (
              <iframe
                src={embedUrl}
                title={`${analystName} on this publication`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="absolute inset-0 h-full w-full border-0"
              />
            ) : (
              <button
                type="button"
                onClick={start}
                aria-label={`Play ${analystName}'s video${duration ? `, ${duration}` : ""}`}
                className="focus-ring group absolute inset-0 h-full w-full cursor-pointer"
              >
                <ClipThumb src={thumbnailUrl} seed={analystId} loading="eager" />
                {/* A wash under the controls, so the glyph and the label hold
                  against a bright frame as well as a dark one. */}
                <span
                  aria-hidden
                  className="absolute inset-0 bg-[linear-gradient(to_top,rgba(0,0,0,0.45),rgba(0,0,0,0.05)_45%,rgba(0,0,0,0.15))]"
                />
                <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--paper)_94%,transparent)] text-[var(--ink)] shadow-lg transition-transform duration-[var(--dur-1)] group-hover:scale-105">
                  <Play size={24} fill="currentColor" strokeWidth={0} className="ml-1" />
                </span>
                <span className="num absolute bottom-4 left-3 rounded-chip bg-black/60 px-2.5 py-1 text-ticker font-semibold text-white">
                  Watch the analyst
                </span>
                {duration ? (
                  <span className="num absolute bottom-4 right-3 rounded-chip bg-black/60 px-2 py-1 text-ticker text-white">
                    {duration}
                  </span>
                ) : null}
                {/* The bar the clip will play along, empty until it does, so
                  the frame reads as a video before anyone presses play. */}
                <span aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-white/30" />
              </button>
            )}
          </div>

          {/* Docked only: a way back to the clip's place in the page, and a way
              to stop it. Without these the reader can neither find it again nor
              get rid of it. */}
          {docked ? (
            <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-1 bg-[linear-gradient(to_bottom,rgba(0,0,0,0.6),transparent)] p-1">
              <button
                type="button"
                onClick={returnToArticle}
                className="focus-ring num rounded px-1.5 py-1 text-ticker text-white/90 hover:text-white"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setPlaying(false)}
                aria-label="Stop the video"
                className="focus-ring rounded p-1 text-white/90 hover:text-white"
              >
                <X size={13} strokeWidth={1.8} />
              </button>
            </div>
          ) : null}
        </div>
      </div>
      <figcaption className="num mt-2 text-ticker text-text-mute">
        {analystName} makes the case{duration ? ` · ${duration}` : ""}
      </figcaption>
    </figure>
  );
}
