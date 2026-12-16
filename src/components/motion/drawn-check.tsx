import { cn } from "@/lib/design/cn";

/**
 * The one small celebration Stoa allows: an ink disc whose tick draws itself.
 * For a confirmed subscription and a publication going live. No confetti.
 */
export function DrawnCheck({ size = 48, className }: { size?: number; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("drawn-check inline-flex shrink-0 items-center justify-center rounded-full bg-[var(--ink)] text-[var(--paper)]", className)}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 24 24"
        width={Math.round(size * 0.5)}
        height={Math.round(size * 0.5)}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    </span>
  );
}
