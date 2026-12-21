"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/design/cn";
import type { StoaEtfSummary } from "@/lib/stoa-etf/types";
import { ETF_HREF, levelLabel, moveClass, movePct } from "@/components/stoa-etf/format";

const REFRESH_MS = 60_000;

/**
 * The Stoa ETF's level and today's move, beside the wordmark. Below `lg` it
 * reads "ETF"; on a phone it drops the level and keeps the move, so it fits
 * the top bar beside the logo. It asks for
 * the figure after the page has drawn, so the nav never waits on prices, and
 * again each minute while the tab is visible. Nothing shows until there is a
 * figure to show.
 */
export function EtfNavPill({ className }: { className?: string }) {
  const [summary, setSummary] = useState<StoaEtfSummary | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/stoa-etf");
        if (!res.ok) return;
        const data = (await res.json()) as StoaEtfSummary | null;
        if (alive && data) setSummary(data);
      } catch {
        /* keep the last figure */
      }
    };
    void load();
    const id = window.setInterval(load, REFRESH_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      alive = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", load);
    };
  }, []);

  if (!summary) return null;

  return (
    <Link
      href={ETF_HREF}
      aria-label={`Stoa ETF, ${levelLabel(summary.level)}, ${summary.changePct >= 0 ? "up" : "down"} ${Math.abs(summary.changePct).toFixed(2)}% today`}
      className={cn(
        "focus-ring min-w-0 shrink items-center overflow-hidden gap-1.5 whitespace-nowrap rounded-chip border border-border bg-surface px-2 py-1 text-ticker hover:border-border-strong lg:gap-2 lg:px-3",
        className,
      )}
    >
      <span className="font-semibold text-text">
        <span className="max-lg:hidden">Stoa </span>ETF
      </span>
      <span className="num tabular-nums text-text max-sm:hidden">{levelLabel(summary.level)}</span>
      <span className={cn("num font-semibold tabular-nums", moveClass(summary.changePct))}>{movePct(summary.changePct)}</span>
    </Link>
  );
}
