"use client";

import { cn } from "@/lib/design/cn";
import {
  PROMOTED_LABEL,
  UNPRICED_PROMOTE_MODEL,
  type PromoteModel,
  type PromoteState,
} from "@/lib/compose/promote";
import { Band } from "@/components/ui/band";

/**
 * Boost: a setting applied to the publication, reached from the Boost tile on
 * the publish screen, or from the published item later.
 *
 * The cost model is injected, so this renders whatever pricing is decided
 * later without being rewritten, and renders honestly while there is none.
 * The one thing it always states is the standing rule: boosted content is
 * labelled as promoted, wherever it appears.
 */
export function PromotePanel({
  state,
  onChange,
  model = UNPRICED_PROMOTE_MODEL,
  /** Wording changes after publish: the same panel, reached from the item. */
  published = false,
}: {
  state: PromoteState;
  onChange: (s: PromoteState) => void;
  model?: PromoteModel;
  published?: boolean;
}) {
  const on = state.boostOnPublish;

  function toggle(next: boolean) {
    onChange({
      ...state,
      boostOnPublish: next,
      modelId: next ? model.id : null,
      optionId: next ? state.optionId : null,
    });
  }

  return (
    <Band block className="band-flush" title={published ? "Boost this" : "Boost it"} accent="Boost">
      <div className="flex flex-col gap-3">
        <button
          type="button"
          role="switch"
          aria-checked={on}
          onClick={() => toggle(!on)}
          className="focus-ring flex w-full items-center justify-between gap-3 rounded-inner bg-surface-2 p-3.5 text-left"
        >
          <span className="text-body font-semibold text-text">
            {published ? "Boost this publication" : "Boost when it goes live"}
          </span>
          <span
            aria-hidden
            className={cn(
              "relative h-5 w-9 shrink-0 rounded-full transition-colors",
              on ? "bg-[var(--ink)]" : "bg-border-strong",
            )}
          >
            <span
              className={cn(
                "absolute top-0.5 size-4 rounded-full bg-surface transition-transform",
                on ? "translate-x-[1.125rem]" : "translate-x-0.5",
              )}
            />
          </span>
        </button>

        {on ? (
          model.options.length > 0 ? (
            <div role="radiogroup" aria-label="How long" className="grid gap-3 sm:grid-cols-3">
              {model.options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={state.optionId === o.id}
                  onClick={() => onChange({ ...state, optionId: o.id, modelId: model.id })}
                  className={cn(
                    "focus-ring flex flex-col gap-1 rounded-inner border p-3.5 text-left",
                    state.optionId === o.id
                      ? "border-[var(--ink)] bg-surface-2"
                      : "border-transparent bg-surface-2 hover:border-border-strong",
                  )}
                >
                  <span className="text-body font-semibold text-text">{o.label}</span>
                  <span className="num text-ticker text-text-mute">{o.costLabel}</span>
                </button>
              ))}
            </div>
          ) : (
            <p className="rounded-inner border border-dashed border-border p-3 text-ticker leading-snug text-text-mute">
              {model.placeholder}
            </p>
          )
        ) : null}

        <p className="text-ticker text-text-mute">
          Boosted posts always show &ldquo;{PROMOTED_LABEL}&rdquo;.
        </p>
      </div>
    </Band>
  );
}
