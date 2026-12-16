"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/design/cn";
import { attachHls } from "@/lib/video/hls";
import { isHlsUrl } from "@/lib/video/direct";

/**
 * The Feed's player: a plain `<video>` we drive ourselves, so the progress bar,
 * mute control, captions and neighbor preloading all behave the way the surface
 * needs. Handles both a stored file and an HLS stream; HLS is the real pipeline
 * and carries the adaptive bitrate ladder.
 */
export function NativeClip({
  src,
  poster,
  muted,
  paused,
  title,
  className,
  onProgress,
  previewSeconds,
  preload = "auto",
  captionUrl,
  onUnplayable,
  onTime,
  controls = false,
  trimStart = 0,
  trimEnd = null,
  seekRef,
  startAt = null,
  onPlaying,
}: {
  src: string;
  poster?: string | null;
  muted: boolean;
  paused: boolean;
  title: string;
  className?: string;
  onProgress?: (ratio: number) => void;
  /** Loop only this many seconds when the publication is a long clip. */
  previewSeconds?: number | null;
  preload?: "none" | "metadata" | "auto";
  /**
   * WebVTT track, and most phone viewers never turn sound on, so this carries
   * the argument. Must be same-origin: a cross-origin track would require
   * `crossOrigin` on the element, which makes the media request itself a CORS
   * request and fails the video outright on a CDN that does not answer it.
   */
  captionUrl?: string | null;
  /** The stream could not be played at all. Let the caller fall back to an embed. */
  onUnplayable?: () => void;
  /** Playback position in seconds, for anything drawn in time with the clip. */
  onTime?: (seconds: number) => void;
  /** The browser's own controls, for a page where the reader chose to watch. */
  controls?: boolean;
  /**
   * The kept region of the clip, from Compose's trim. Playback starts at
   * `trimStart` and turns back there when it reaches `trimEnd`; what was cut
   * is never shown. Positions reported through `onTime` stay in the untrimmed
   * clip's seconds, which is what the overlays are timed on.
   */
  trimStart?: number;
  trimEnd?: number | null;
  /**
   * Filled with a function that moves playback to a ratio of the window
   * that plays (the kept region, shortened by any preview cap), for a scrub
   * bar drawn by the surface. Null until the element exists.
   */
  seekRef?: React.MutableRefObject<((ratio: number) => void) | null>;
  /**
   * Seconds into the playing window to start from, once, when the file is
   * ready: a cart reference opening the video at the moment it was tapped.
   */
  startAt?: number | null;
  /** Fires when the element is actually playing, so a poster can lift then. */
  onPlaying?: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const hls = isHlsUrl(src);
  /**
   * True only while hls.js is driving the element. Safari plays HLS natively,
   * in which case the element's own `error` event is the only signal that the
   * stream is dead; hls.js reports its own fatal errors, so double-reporting
   * would fall back before it has tried to recover.
   */
  const hlsJsActive = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.muted = muted;
  }, [muted]);

  /**
   * HLS needs either native support or hls.js attached to the element, so the
   * source is set here rather than through the `src` attribute. A stored file
   * still uses the attribute, which keeps the common path declarative.
   */
  useEffect(() => {
    const el = ref.current;
    if (!el || !hls) return;
    let cancelled = false;
    let attachment: { destroy: () => void } | null = null;
    hlsJsActive.current = false;

    void attachHls(el, src, () => onUnplayable?.()).then((result) => {
      if (cancelled) {
        result?.destroy();
        return;
      }
      if (result) {
        attachment = result;
        hlsJsActive.current = true;
      } else {
        // Native HLS: the attribute is all Safari needs.
        el.src = src;
      }
    });

    return () => {
      cancelled = true;
      hlsJsActive.current = false;
      attachment?.destroy();
    };
  }, [hls, src, onUnplayable]);

  /**
   * Autoplay with sound is rejected unless the browser thinks the reader has
   * earned it, and a rejected play() leaves a frozen poster rather than an
   * error. So a remembered sound-on preference falls back to muted playback
   * instead of showing nothing: a silent clip is recoverable, a dead frame is
   * not. The mute control still reflects what the reader asked for.
   */
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (paused) {
      el.pause();
      return;
    }
    void el.play().catch(() => {
      if (el.muted) return;
      el.muted = true;
      void el.play().catch(() => undefined);
    });
  }, [paused, src, muted]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const start = trimStart > 0 ? trimStart : 0;
    const cut = trimEnd && trimEnd > start ? trimEnd : null;
    const cap = previewSeconds && previewSeconds > 0 ? previewSeconds : null;
    // The window that plays: the kept region, shortened further by a Feed
    // preview cap. Both ends are in the untrimmed clip's seconds.
    const end = cap ? Math.min(start + cap, cut ?? Infinity) : cut;
    const windowed = start > 0 || end != null;
    // Never past the file itself. A stored edit can describe a longer clip
    // than the one playing (a demo clip standing in for one that cannot
    // play), and a seek past the file's end wraps the clip back to its start.
    const endAt = () => (end != null && Number.isFinite(el.duration) && el.duration > 0 ? Math.min(end, el.duration) : end);
    const total = () => {
      const e = endAt();
      return e != null ? e - start : el.duration - start;
    };
    if (seekRef) {
      seekRef.current = (ratio) => {
        const span = total();
        if (!Number.isFinite(span) || span <= 0) return;
        el.currentTime = start + Math.min(1, Math.max(0, ratio)) * span;
        // Report the new position at once: a bar that waits for the next
        // timeupdate snaps back under the finger for a beat.
        onTime?.(el.currentTime);
        onProgress?.(Math.min(1, Math.max(0, el.currentTime - start) / span));
      };
    }
    if (!windowed && !onProgress && !onTime) {
      return () => {
        if (seekRef) seekRef.current = null;
      };
    }
    const tick = () => {
      // A native loop lands at 0, and a reader's own scrub can land before
      // the kept region: both go back to its start.
      if (start > 0 && el.currentTime < start - 0.05) {
        el.currentTime = start;
        return;
      }
      const e = endAt();
      if (e != null && el.currentTime >= e) {
        el.currentTime = start;
      }
      onTime?.(el.currentTime);
      if (!onProgress) return;
      const span = total();
      if (span > 0) onProgress(Math.min(1, Math.max(0, el.currentTime - start) / span));
    };
    el.addEventListener("timeupdate", tick);
    el.addEventListener("seeked", tick);
    if (start > 0) el.addEventListener("loadedmetadata", tick);
    return () => {
      if (seekRef) seekRef.current = null;
      el.removeEventListener("timeupdate", tick);
      el.removeEventListener("seeked", tick);
      el.removeEventListener("loadedmetadata", tick);
    };
  }, [onProgress, onTime, previewSeconds, trimStart, trimEnd, seekRef]);

  // Start partway in, once per file: the window's own start plus `startAt`,
  // kept inside the window.
  const startedAt = useRef<string | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || startAt == null || startAt <= 0 || startedAt.current === src) return;
    const jump = () => {
      if (startedAt.current === src) return;
      startedAt.current = src;
      const from = trimStart > 0 ? trimStart : 0;
      const end = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : Infinity;
      el.currentTime = Math.min(from + startAt, Math.max(from, end - 1));
    };
    if (el.readyState >= 1) jump();
    else el.addEventListener("loadedmetadata", jump, { once: true });
    return () => el.removeEventListener("loadedmetadata", jump);
  }, [startAt, src, trimStart]);

  /**
   * A dead file, a refused manifest, or a codec the browser will not decode.
   *
   * This has to cover native HLS as well as stored files: on iPhone, which is
   * the device most likely to be watching, HLS plays through the element itself
   * and this event is the only way to learn the stream failed. Skipped only
   * while hls.js is attached, because it raises its own fatal errors.
   */
  useEffect(() => {
    const el = ref.current;
    if (!el || !onUnplayable) return;
    const onError = () => {
      if (hlsJsActive.current) return;
      onUnplayable();
    };
    // A source the browser rejects outright fails during commit, before this
    // effect can subscribe, and that event is never replayed. Reading the
    // element's current error catches the failure that already happened.
    if (el.error && !hlsJsActive.current) onUnplayable();
    el.addEventListener("error", onError);
    return () => el.removeEventListener("error", onError);
  }, [onUnplayable, src]);

  useEffect(() => {
    const el = ref.current;
    if (!el || !onPlaying) return;
    const fire = () => onPlaying();
    el.addEventListener("playing", fire);
    return () => el.removeEventListener("playing", fire);
  }, [onPlaying]);

  /**
   * Captions default to showing, because a feed clip plays muted and a silent
   * face makes no argument. Set from script rather than markup: `default` on a
   * `<track>` is only honored on first load, so a track that arrives with a
   * later src (or a remount) would stay hidden.
   */
  useEffect(() => {
    const el = ref.current;
    if (!el || !captionUrl) return;
    const show = () => {
      const track = el.textTracks[0];
      if (track) track.mode = "showing";
    };
    show();
    el.textTracks.addEventListener("addtrack", show);
    return () => el.textTracks.removeEventListener("addtrack", show);
  }, [captionUrl]);

  return (
    <video
      ref={ref}
      src={hls ? undefined : src}
      poster={poster ?? undefined}
      title={title}
      playsInline
      loop
      muted={muted}
      preload={preload}
      controls={controls}
      autoPlay={!paused}
      className={cn("absolute inset-0 h-full w-full object-cover", className)}
    >
      {captionUrl ? (
        <track kind="captions" src={captionUrl} srcLang="en" label="English" default />
      ) : null}
    </video>
  );
}
