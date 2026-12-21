"use client";

import { cn } from "@/lib/design/cn";
import { ComposeBackLink } from "@/components/compose/compose-back-link";

/**
 * The bar across the top of Compose, on the picker and in the workspace: the
 * way back (named for the type being made), the steps in the middle, and on
 * the right whatever the caller puts there (the draft's save state, or
 * Preview and Save changes on a live piece).
 *
 * Back pops the in-app stack (Today, Studio, the type picker) the way
 * Instagram and CapCut do; it only falls through to Studio when Compose
 * was the first page.
 *
 * It is one block in the flow. Nothing here sticks: the columns under it
 * scroll on their own, so it never has to.
 */
export function ComposeHeader({
  crumb,
  steps,
  children,
  className,
}: {
  /** The type being made, e.g. "Thesis": the label of the way back. */
  crumb?: string | null;
  /** The step tracker, set in the middle of the bar. */
  steps?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-[3.5rem] items-center gap-3 border-b border-border bg-surface px-3 py-2 md:grid md:grid-cols-[1fr_auto_1fr] md:gap-4 md:px-6",
        className,
      )}
    >
      <ComposeBackLink>
        <span className={cn(steps ? "sr-only md:not-sr-only" : undefined)}>{crumb ?? "Back"}</span>
      </ComposeBackLink>
      <div className="flex min-w-0 flex-1 justify-center">{steps}</div>
      <div className="flex min-w-0 shrink-0 items-center justify-end gap-3">{children}</div>
    </div>
  );
}
