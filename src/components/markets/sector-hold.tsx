"use client";

import { useRouter } from "next/navigation";
import { shortName } from "@/lib/extension/names";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { bubbleCenters, bubbleTop, HOLD_MS, HOLD_SLOP_PX, nearestBubble, pickAt } from "@/lib/markets/hold-pick";
import type { SectorLeader } from "@/lib/markets/types";

interface Picker {
  centers: number[];
  y: number;
  /** The bubble under the finger, or -1 when the finger slid away to cancel. */
  index: number;
  /** The phone took the touch away mid-hold: the bubbles stay up and are tapped instead. */
  open?: boolean;
}

function buzz(ms: number) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms);
}

/**
 * Press and hold a sector card on a phone: its biggest companies pop up as
 * bubbles above the finger, sliding left or right picks one (a light buzz on
 * each change), and letting go opens that company. A quick tap still opens
 * the sector. A mouse does the same with a press and hold (the hover panel
 * stays for a plain hover); Escape cancels. If the phone takes
 * the touch away mid-hold (iPhone browsers can), the bubbles stay up and a tap
 * on one opens it.
 */
export function useHoldToPick(leaders: SectorLeader[]) {
  const router = useRouter();
  const ref = useRef<HTMLDivElement | null>(null);
  const [picker, setPicker] = useState<Picker | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const held = useRef(false);
  const current = useRef<Picker | null>(null);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const show = (p: Picker | null) => {
    current.current = p;
    setPicker(p);
  };

  const leadersRef = useRef(leaders);
  useEffect(() => {
    leadersRef.current = leaders;
  }, [leaders]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t || e.touches.length > 1 || leadersRef.current.length === 0) return;
      held.current = false;
      start.current = { x: t.clientX, y: t.clientY };
      const { clientX, clientY } = t;
      clear();
      timer.current = setTimeout(() => {
        held.current = true;
        const centers = bubbleCenters(clientX, leadersRef.current.length, window.innerWidth);
        show({ centers, y: clientY, index: nearestBubble(clientX, centers) });
        buzz(12);
      }, HOLD_MS);
    };
    const onMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      if (!held.current) {
        const s = start.current;
        if (s && Math.hypot(t.clientX - s.x, t.clientY - s.y) > HOLD_SLOP_PX) clear();
        return;
      }
      e.preventDefault();
      const p = current.current;
      if (!p) return;
      const index = pickAt(t.clientX, t.clientY, p.y, p.centers);
      if (index !== p.index) {
        if (index >= 0) buzz(6);
        show({ ...p, index });
      }
    };
    const onEnd = (e: TouchEvent) => {
      clear();
      const p = current.current;
      if (!held.current || !p) return;
      e.preventDefault();
      show(null);
      const pick = leadersRef.current[p.index];
      if (pick) router.push(`/markets/${encodeURIComponent(pick.symbol)}`);
    };
    const onCancel = () => {
      clear();
      const p = current.current;
      if (held.current && p && p.index >= 0) show({ ...p, open: true });
      else show(null);
      held.current = false;
    };
    let lastTouch = 0;
    const touched = () => {
      lastTouch = Date.now();
    };
    const onMouseMove = (e: MouseEvent) => {
      if (!held.current) {
        const s = start.current;
        if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > HOLD_SLOP_PX) stopMouse();
        return;
      }
      const p = current.current;
      if (!p) return;
      const index = pickAt(e.clientX, e.clientY, p.y, p.centers);
      if (index !== p.index) show({ ...p, index });
    };
    const onMouseUp = () => {
      stopMouse();
      const p = current.current;
      if (!held.current || !p) return;
      show(null);
      setTimeout(() => {
        held.current = false;
      }, 0);
      const pick = leadersRef.current[p.index];
      if (pick) router.push(`/markets/${encodeURIComponent(pick.symbol)}`);
    };
    const onMouseKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || !held.current) return;
      stopMouse();
      held.current = false;
      show(null);
    };
    const stopMouse = () => {
      clear();
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("keydown", onMouseKey);
    };
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0 || Date.now() - lastTouch < 800 || leadersRef.current.length === 0) return;
      if ((e.target as Element | null)?.closest("button")) return;
      held.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      const { clientX, clientY } = e;
      stopMouse();
      window.addEventListener("mousemove", onMouseMove);
      window.addEventListener("mouseup", onMouseUp);
      window.addEventListener("keydown", onMouseKey);
      timer.current = setTimeout(() => {
        held.current = true;
        const centers = bubbleCenters(clientX, leadersRef.current.length, window.innerWidth);
        show({ centers, y: clientY, index: nearestBubble(clientX, centers) });
      }, HOLD_MS);
    };
    el.addEventListener("touchstart", touched, { passive: true });
    el.addEventListener("mousedown", onMouseDown);
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd, { passive: false });
    el.addEventListener("touchcancel", onCancel);
    return () => {
      clear();
      stopMouse();
      el.removeEventListener("touchstart", touched);
      el.removeEventListener("mousedown", onMouseDown);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("touchcancel", onCancel);
    };
  }, [router]);

  const handlers = {
    onClickCapture: (e: React.MouseEvent) => {
      if (!held.current) return;
      e.preventDefault();
      e.stopPropagation();
      held.current = false;
    },
    onContextMenu: (e: React.MouseEvent) => {
      if (held.current || timer.current) e.preventDefault();
    },
  };

  useEffect(() => {
    if (!picker?.open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") show(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [picker?.open]);

  const overlay =
    picker && typeof document !== "undefined"
      ? createPortal(
          <HoldBubbles
            leaders={leaders}
            picker={picker}
            onPick={(symbol) => {
              show(null);
              router.push(`/markets/${encodeURIComponent(symbol)}`);
            }}
            onClose={() => show(null)}
          />,
          document.body,
        )
      : null;

  return { ref, handlers, overlay };
}

/** Keep the label on screen: near an edge it hangs inward from the bubble instead of centring on it. */
function labelStyle(top: number, x: number): React.CSSProperties {
  const w = typeof window === "undefined" ? 390 : window.innerWidth;
  const shift = x < w * 0.3 ? "-24px" : x > w * 0.7 ? "calc(-100% + 24px)" : "-50%";
  return { top, left: x, transform: `translateX(${shift})` };
}

function HoldBubbles({
  leaders,
  picker,
  onPick,
  onClose,
}: {
  leaders: SectorLeader[];
  picker: Picker;
  onPick: (symbol: string) => void;
  onClose: () => void;
}) {
  const chosen = leaders[picker.index];
  const top = bubbleTop(picker.y);
  const change = chosen?.changePercent;
  return (
    <div
      className={picker.open ? "markets-hold is-open" : "markets-hold"}
      aria-hidden={!picker.open}
      onClick={picker.open ? onClose : undefined}
    >
      {picker.index < 0 && !picker.open && (
        <p
          className="markets-hold-label"
          style={labelStyle(top - 44, (picker.centers[0]! + picker.centers[picker.centers.length - 1]!) / 2)}
        >
          <span className="font-semibold text-text">Let go to cancel</span>
        </p>
      )}
      {chosen && (
        <p className="markets-hold-label" style={labelStyle(top - 44, picker.centers[picker.index]!)}>
          <span className="font-semibold text-text">{shortName(chosen.symbol, chosen.company)}</span>
          {change != null && (
            <span className={change >= 0 ? "text-gain" : "text-loss"}>
              {" "}
              {change >= 0 ? "+" : ""}
              {change.toFixed(1)}%
            </span>
          )}
        </p>
      )}
      {leaders.map((l, i) =>
        picker.open ? (
          <button
            key={l.symbol}
            type="button"
            className={i === picker.index ? "markets-hold-bubble is-on" : "markets-hold-bubble"}
            style={{ top, left: picker.centers[i] }}
            aria-label={`Open ${l.company}`}
            onClick={(e) => {
              e.stopPropagation();
              onPick(l.symbol);
            }}
          >
            <span className="markets-glance-ticker">{l.symbol}</span>
          </button>
        ) : (
          <span
            key={l.symbol}
            className={i === picker.index ? "markets-hold-bubble is-on" : "markets-hold-bubble"}
            style={{ top, left: picker.centers[i], animationDelay: `${i * 30}ms` }}
          >
            <span className="markets-glance-ticker">{l.symbol}</span>
          </span>
        ),
      )}
    </div>
  );
}
