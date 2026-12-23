import type { ReactNode } from "react";
import type { PublicationType } from "@/lib/compose/modes";
import { cn } from "@/lib/design/cn";

/**
 * The pictures on the Compose start screen: each type drawn as the post it
 * becomes, with sample words, a ticker and a move, so the creator sees the
 * thing they are about to make rather than grey bars. Drawn in CSS and SVG,
 * so they stay sharp and follow the theme.
 */
export function TypeSketch({ type, small = false }: { type: PublicationType; small?: boolean }) {
  if (small) return <SmallSketch type={type} />;
  switch (type) {
    case "video":
      return <VideoSketch />;
    case "brief":
      return <BriefSketch />;
    case "thesis":
      return <ThesisSketch />;
    case "call":
      return <CallSketch />;
  }
}

function Up({ children }: { children: ReactNode }) {
  return <span className="num text-gain">{children}</span>;
}

function Avatar({ initials, className }: { initials: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[0.5rem] font-semibold text-text-mute",
        className,
      )}
    >
      {initials}
    </span>
  );
}

/** A rising line, for the charts in the pictures. */
function Line({ className, area = false }: { className?: string; area?: boolean }) {
  const d = "M0 34 L12 30 L22 32 L34 22 L46 25 L58 15 L70 18 L82 8 L100 4";
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none" className={className} aria-hidden>
      {area ? <path d={`${d} L100 40 L0 40 Z`} className="fill-[var(--gain)] opacity-15" /> : null}
      <path d={d} fill="none" vectorEffect="non-scaling-stroke" strokeWidth={1.75} className="stroke-[var(--gain)]" />
    </svg>
  );
}

function VideoSketch() {
  return (
    <span
      aria-hidden
      className="relative flex h-[11.5rem] w-[7.25rem] flex-col justify-between overflow-hidden rounded-inner bg-[var(--ink)] p-2 text-white shadow-[var(--shadow-card)]"
    >
      <span className="absolute inset-0 bg-[radial-gradient(120%_80%_at_30%_20%,rgba(255,255,255,0.16),transparent_60%)]" />
      <span className="relative flex items-center gap-1 text-[0.55rem] font-semibold">
        <span className="num rounded-full bg-white/15 px-1.5 py-0.5">MU</span>
        <span className="num rounded-full bg-white/15 px-1.5 py-0.5 text-[var(--gain)]">▲ 2.1%</span>
      </span>
      <span className="relative mx-auto w-[85%] rounded-[6px] bg-surface p-1.5 text-text">
        <span className="block text-[0.5rem] text-text-mute">Street vs me</span>
        <span className="num mt-0.5 flex justify-between text-[0.6rem] font-semibold">
          <span>$37.1B</span>
          <Up>$39.4B</Up>
        </span>
        <Line className="mt-1 h-4 w-full" />
      </span>
      <span className="relative">
        <span className="block text-[0.65rem] font-semibold leading-tight">HBM is sold out through next year</span>
        <span className="mt-1.5 flex items-center gap-1">
          <span className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/25">
            <span className="block h-full w-2/5 bg-white" />
          </span>
          <span className="num text-[0.5rem] text-white/80">0:24</span>
        </span>
      </span>
    </span>
  );
}

function BriefSketch() {
  return (
    <span
      aria-hidden
      className="flex w-full max-w-[12.5rem] flex-col gap-2 rounded-inner border border-border bg-surface p-3 text-left shadow-[var(--shadow-card)]"
    >
      <span className="flex items-center gap-1.5">
        <Avatar initials="DR" />
        <span className="whitespace-nowrap text-[0.6rem] font-semibold text-text">Dana R.</span>
        <span className="whitespace-nowrap text-[0.55rem] text-text-mute">· Brief</span>
      </span>
      <span className="text-[0.7rem] leading-snug text-text">
        Micron guided above the street. HBM is sold out through next year and pricing holds.
      </span>
      <span className="flex items-center justify-between">
        <span className="flex items-center gap-1 text-[0.55rem] font-semibold">
          <span className="num rounded-full bg-surface-2 px-1.5 py-0.5 text-text">MU</span>
          <span className="num whitespace-nowrap rounded-full border border-[var(--gain)] px-1.5 py-0.5 text-gain">▲ Long</span>
        </span>
        <span className="num whitespace-nowrap text-[0.5rem] text-text-mute">96 / 300</span>
      </span>
    </span>
  );
}

function ThesisSketch() {
  return (
    <span
      aria-hidden
      className="flex w-full max-w-[12.5rem] flex-col gap-1.5 overflow-hidden rounded-inner border border-border bg-surface p-3 text-left shadow-[var(--shadow-card)]"
    >
      <span className="font-display text-[0.8rem] font-semibold leading-tight text-text">
        Packaging, not wafers, gates the next leg
      </span>
      <span className="text-[0.5rem] text-text-mute">Thesis · 6 min read</span>
      <span className="relative mt-0.5 block h-12 rounded-[4px] bg-surface-2 px-1 pt-1">
        <span className="absolute inset-x-1 top-1/3 border-t border-dashed border-border" />
        <span className="absolute inset-x-1 top-2/3 border-t border-dashed border-border" />
        <Line area className="relative h-full w-full" />
      </span>
      <span className="text-[0.55rem] leading-snug text-text-mute">
        The supply ceiling everyone models was set before the new capacity came online.
      </span>
      <span className="mt-0.5 text-[0.6rem] font-semibold text-text">The bottleneck</span>
      <span className="h-1 w-full rounded-full bg-border" />
      <span className="h-1 w-4/5 rounded-full bg-border" />
    </span>
  );
}

function CallSketch() {
  return (
    <span
      aria-hidden
      className="flex w-full max-w-[12.5rem] flex-col gap-2 rounded-inner border border-border bg-surface p-3 text-left shadow-[var(--shadow-card)]"
    >
      <span className="flex items-baseline justify-between">
        <span>
          <span className="t-ticker block text-[1.05rem] font-semibold text-text">NVDA</span>
          <span className="text-[0.55rem] text-text-mute">Nvidia</span>
        </span>
        <span className="num whitespace-nowrap rounded-full bg-gain px-2 py-0.5 text-[0.6rem] font-semibold">▲ Long</span>
      </span>
      <span className="relative block h-14">
        <Line className="absolute inset-y-0 left-0 h-full w-[62%]" />
        <span className="absolute inset-y-0 left-[62%] right-0 rounded-[4px] bg-surface-2" />
        <span className="absolute inset-y-0 left-[62%] border-l border-dashed border-text-mute" />
      </span>
      <span className="flex gap-1 text-[0.5rem]">
        {["1w", "1m", "3 months", "1y"].map((t) => (
          <span
            key={t}
            className={cn(
              "num whitespace-nowrap rounded-full px-1.5 py-0.5",
              t === "3 months" ? "bg-[var(--ink)] text-[var(--paper)]" : "bg-surface-2 text-text-mute",
            )}
          >
            {t}
          </span>
        ))}
      </span>
    </span>
  );
}

/** The phone row's picture: the same post, small enough to sit beside its name. */
function SmallSketch({ type }: { type: PublicationType }) {
  if (type === "video") {
    return (
      <span aria-hidden className="relative flex h-16 w-11 shrink-0 flex-col justify-end overflow-hidden rounded-inner bg-[var(--ink)] p-1">
        <Line className="absolute inset-x-1 top-4 h-5 w-[calc(100%-0.5rem)]" />
        <span className="h-[2px] w-full overflow-hidden rounded-full bg-white/25">
          <span className="block h-full w-2/5 bg-white" />
        </span>
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className="flex h-16 w-11 shrink-0 flex-col gap-1 overflow-hidden rounded-inner border border-border bg-surface p-1.5"
    >
      {type === "call" ? (
        <>
          <span className="t-ticker text-[0.5rem] font-semibold text-text">NVDA</span>
          <span className="num self-start rounded-full bg-gain px-1 text-[0.45rem] font-semibold">▲</span>
          <Line className="mt-auto h-4 w-full" />
        </>
      ) : type === "thesis" ? (
        <>
          <span className="h-1.5 w-full rounded-full bg-[var(--ink)]" />
          <Line area className="h-5 w-full" />
          <span className="h-1 w-full rounded-full bg-border" />
          <span className="h-1 w-3/4 rounded-full bg-border" />
        </>
      ) : (
        <>
          <span className="h-2.5 w-2.5 rounded-full bg-surface-2" />
          <span className="h-1 w-full rounded-full bg-text-mute/40" />
          <span className="h-1 w-4/5 rounded-full bg-text-mute/40" />
          <span className="mt-auto h-1.5 w-5 rounded-full border border-[var(--gain)]" />
        </>
      )}
    </span>
  );
}
