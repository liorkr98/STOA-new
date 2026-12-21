"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { bubbleCenters, HOLD_MS, HOLD_SLOP_PX, nearestBubble } from "@/lib/markets/hold-pick";
import type { SectorLeader } from "@/lib/markets/types";

interface Picker {
  centers: number[];
  y: number;
  index: number;
}

function buzz(ms: number) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms);
}

/**
 * Press and hold a sector card on a phone: its biggest companies pop up as
 * bubbles above the finger, sliding left or right picks one (a light buzz on
 * each change), and letting go opens that company. A quick tap still opens
 * the sector. Touch only; a mouse keeps the hover panel.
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
      const index = nearestBubble(t.clientX, p.centers);
      if (index !== p.index) {
        buzz(6);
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
      held.current = false;
      show(null);
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd, { passive: false });
    el.addEventListener("touchcancel", onCancel);
    return () => {
      clear();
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

  const overlay =
    picker && typeof document !== "undefined"
      ? createPortal(<HoldBubbles leaders={leaders} picker={picker} />, document.body)
      : null;

  return { ref, handlers, overlay };
}

function HoldBubbles({ leaders, picker }: { leaders: SectorLeader[]; picker: Picker }) {
  const chosen = leaders[picker.index];
  const top = Math.max(picker.y - 96, 72);
  const change = chosen?.changePercent;
  return (
    <div className="markets-hold" aria-hidden>
      {chosen && (
        <p className="markets-hold-label" style={{ top: top - 44, left: picker.centers[picker.index] }}>
          <span className="font-semibold text-text">{chosen.company}</span>
          {change != null && (
            <span className={change >= 0 ? "text-gain" : "text-loss"}>
              {" "}
              {change >= 0 ? "+" : ""}
              {change.toFixed(1)}%
            </span>
          )}
        </p>
      )}
      {leaders.map((l, i) => (
        <span
          key={l.symbol}
          className={i === picker.index ? "markets-hold-bubble is-on" : "markets-hold-bubble"}
          style={{ top, left: picker.centers[i], animationDelay: `${i * 30}ms` }}
        >
          <span className="markets-glance-ticker">{l.symbol}</span>
        </span>
      ))}
    </div>
  );
}
