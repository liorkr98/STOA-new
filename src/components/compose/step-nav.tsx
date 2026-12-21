"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/design/cn";
import type { StepDef, StepKey, StepState } from "@/lib/compose/steps";
import { buttonClass } from "@/components/ui/button";

/**
 * The tracker in the middle of the Compose bar: the spine's steps, then
 * Publish, as pills joined by a hairline (the Today and Markets line).
 *
 * Three things have to be readable at a glance: where you are, what you have
 * already filled in, and what you have not reached. The current pill is
 * filled ink, a done step carries an ink tick, and a step not yet reached is
 * dimmed and not clickable. After the first pass every step is a tab.
 *
 * A feature editor (stance, cards, boost) sits under Publish, so Publish is
 * the current pill there too.
 */
export function StepNav({
  steps,
  current,
  stateOf,
  reachable,
  onGo,
  publish,
}: {
  steps: StepDef[];
  /** Null off the spine (the publish screen, a feature editor). */
  current: StepKey | null;
  stateOf: (key: StepKey) => StepState;
  /** True once the creator has been here, or has finished the first pass. */
  reachable: (key: StepKey) => boolean;
  onGo: (key: StepKey) => void;
  /** The last pill: Publish. Current whenever the screen is off the spine. */
  publish?: { reachable: boolean; onGo: () => void };
}) {
  const pills: { key: string; label: string; active: boolean; done: boolean; open: boolean; go: () => void }[] =
    steps.map((s) => ({
      key: s.key,
      label: s.key === "brief" || s.key === "thesis" ? "Write" : s.label,
      active: s.key === current,
      done: stateOf(s.key) === "done",
      open: reachable(s.key),
      go: () => onGo(s.key),
    }));
  if (publish) {
    pills.push({
      key: "publish",
      label: "Publish",
      active: current === null,
      done: false,
      open: publish.reachable || current === null,
      go: publish.onGo,
    });
  }
  return (
    <nav aria-label="Steps" className="min-w-0">
      <ol className="flex items-center gap-1 overflow-x-auto [scrollbar-width:none] md:gap-1.5">
        {pills.map((p, i) => (
          <li key={p.key} className="flex shrink-0 items-center gap-1 md:gap-1.5">
            {i > 0 ? <span aria-hidden className="h-px w-3 bg-border-strong md:w-6" /> : null}
            <button
              type="button"
              onClick={() => p.open && !p.active && p.go()}
              disabled={!p.open}
              aria-current={p.active ? "step" : undefined}
              title={p.open ? undefined : "Reach this step to open it"}
              className={cn(
                "focus-ring flex items-center gap-2 rounded-button p-1 text-ticker transition-colors sm:pr-3",
                p.active && "pr-3",
                p.active ? "bg-[var(--ink)] font-semibold text-[var(--paper)]" : p.open ? "text-text hover:bg-surface-2" : "cursor-not-allowed text-text-mute",
              )}
            >
              <span
                className={cn(
                  "num flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full text-ticker tabular-nums",
                  p.active
                    ? "bg-[var(--paper)] text-text"
                    : p.done
                      ? "bg-[var(--ink)] text-[var(--paper)]"
                      : "border border-border-strong",
                )}
              >
                {p.done && !p.active ? <Check size={12} aria-hidden strokeWidth={3} /> : i + 1}
              </span>
              <span className={cn(!p.active && "sr-only sm:not-sr-only")}>{p.label}</span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * The heading above each screen's content, and the one button under it.
 *
 * One forward button, whose label is what pressing it will do. When it
 * cannot advance, the reason sits beside it in words until it is fixed,
 * rather than the button greying out and leaving the creator to guess why.
 */
export function StepFrame({
  title,
  accent,
  hideTitle = false,
  blurb,
  back,
  next,
  note,
  status,
  children,
}: {
  /** The screen's heading: "Add your video", "Ready to publish". */
  title: string;
  /** The one word of the heading drawn in coral (the block rule). */
  accent?: string;
  /** On the writing screens the headline field leads, so the heading is for screen readers only. */
  hideTitle?: boolean;
  /** Only where a rule has to be stated (a live publication's read-only clip). */
  blurb?: string;
  back: { label: string; onPress: () => void } | null;
  /** The forward button. Null on the publish screen, which publishes instead. */
  next: { label: string; onPress: () => void } | null;
  /** Why the last press did not advance. Cleared once it is no longer true. */
  note: string | null;
  /** The draft's save state, in words, beside the forward button. */
  status?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title}>
      <div className={cn(hideTitle ? "sr-only" : "mb-6")}>
        <h2 className="font-display text-headline font-semibold leading-tight tracking-tight">
          <Accented text={title} word={accent} />
        </h2>
        {blurb ? (
          <p className="mt-2 max-w-[62ch] text-body leading-relaxed text-text-mute">{blurb}</p>
        ) : null}
      </div>

      {children}

      {/* The buttons sit under the work rather than at the bottom of the
          viewport: a short step should end where its content ends. */}
      {back || next || status ? (
        <div className="mt-7 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          {back ? (
            <button
              type="button"
              onClick={back.onPress}
              className="num focus-ring rounded-button border border-border px-3.5 py-2.5 text-ticker text-text-mute transition-colors hover:border-border-strong hover:text-text"
            >
              {back.label}
            </button>
          ) : null}
          {status ? <div className="min-w-0 flex-1 basis-[10rem]">{status}</div> : null}
          <div className="ml-auto flex min-w-0 items-center gap-3">
            {note ? (
              <p role="alert" className="max-w-[44ch] text-right text-ticker leading-snug text-[var(--error)]">
                {note}
              </p>
            ) : null}
            {next ? (
              <button
                type="button"
                onClick={next.onPress}
                className={buttonClass("ink", "md", "shrink-0")}
              >
                {next.label}
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function Accented({ text, word }: { text: string; word?: string }) {
  const at = word ? text.indexOf(word) : -1;
  if (!word || at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span className="text-coral">{word}</span>
      {text.slice(at + word.length)}
    </>
  );
}
