"use client";

import { CALL_TIMEFRAMES, callTimeframeLabel, type CallTimeframe } from "@/lib/compose/call";
import { Check, X } from "lucide-react";
import { cn } from "@/lib/design/cn";
import { Button } from "@/components/ui/button";
import type { AccessType, Direction } from "@/lib/types";
import type { Plan } from "@/lib/db/plans";
import type { SymbolLookup } from "@/lib/market/use-symbol-lookup";
import { PlanTierSelect } from "@/components/profile/plan-tier-select";
import { PerkAccessSelect } from "@/components/profile/perk-access-select";
import { Band } from "@/components/ui/band";

const inputClass =
  "w-full rounded-field border border-border bg-bg px-3 py-2 text-body focus-ring placeholder:text-text-mute";

export interface DisclosureState {
  positionHeld: boolean | null;
  compTied: boolean | null;
  compDetail: string;
  viewsCertified: boolean;
}

export function disclosuresAnswered(d: DisclosureState): boolean {
  return d.positionHeld !== null && d.compTied !== null && d.viewsCertified;
}

function YesNo({
  value,
  onChange,
  idBase,
}: {
  value: boolean | null;
  onChange: (v: boolean) => void;
  idBase: string;
}) {
  return (
    <div role="radiogroup" aria-labelledby={idBase} className="flex gap-1.5">
      {([true, false] as const).map((v) => (
        <button
          key={String(v)}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "rounded-button border px-3 py-1 text-ticker font-medium transition-colors focus-ring",
            value === v
              ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
              : "border-border text-text-mute hover:border-border-strong hover:text-text",
          )}
        >
          {v ? "Yes" : "No"}
        </button>
      ))}
    </div>
  );
}

/**
 * What the block says under the ticker field once it has looked the symbol
 * up. A typo and a real name look the same in the field, and until publish
 * nothing used to tell them apart; this is the tell. The company name says
 * "this is the one you meant", and a Treasury tenor says out loud that its
 * level is a yield.
 */
function SymbolStatus({
  lookup,
  onRetry,
}: {
  lookup: SymbolLookup;
  onRetry?: () => void;
}) {
  if (lookup.status === "idle") return null;
  if (lookup.status === "checking") {
    return (
      <p className="t-meta mt-2 text-ticker" aria-live="polite">
        Checking {lookup.symbol}...
      </p>
    );
  }
  if (lookup.status === "missing") {
    return (
      <p
        className="mt-2 flex items-start gap-1.5 text-ticker leading-snug text-[var(--down)]"
        role="alert"
      >
        <X size={13} aria-hidden className="mt-px shrink-0" />
        <span>
          <span className="num font-semibold">{lookup.symbol}</span> was not
          found. Check the symbol.
        </span>
      </p>
    );
  }
  if (lookup.status === "failed") {
    return (
      <p
        className="mt-2 flex items-start gap-1.5 text-ticker leading-snug text-[var(--down)]"
        role="alert"
      >
        <X size={13} aria-hidden className="mt-px shrink-0" />
        <span>
          Could not check {lookup.symbol} just now.{" "}
          {onRetry ? (
            <button
              type="button"
              onClick={onRetry}
              className="underline focus-ring rounded"
            >
              Try again
            </button>
          ) : null}
        </span>
      </p>
    );
  }
  const r = lookup.resolved;
  const what =
    r.kind === "equity"
      ? [r.name, r.exchange].filter(Boolean).join(" · ")
      : [r.name, r.quotedAsYield ? "quoted as a yield" : r.unit]
          .filter(Boolean)
          .join(" · ");
  return (
    <div className="mt-2" aria-live="polite">
      <p className="flex items-start gap-1.5 text-ticker leading-snug text-text-mute">
        <Check
          size={13}
          aria-hidden
          className="mt-px shrink-0 text-[var(--ok)]"
        />
        <span>
          <span className="num font-semibold text-text">{r.symbol}</span>
          {what ? (
            <span> · {what}</span>
          ) : (
            <span> · recognised, priced live</span>
          )}
        </span>
      </p>
      {r.directionNote ? (
        <p className="t-meta mt-1 pl-[19px] text-ticker leading-snug">
          {r.directionNote}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The stance: the publication's ticker and its direction. A live
 * publication's stance is frozen with its ticker, so the fields are replaced
 * by a plain statement of it.
 */
export function StancePanel({
  ticker,
  onTicker,
  lookup = { status: "idle" },
  onRetryLookup,
  direction,
  onDirection,
  frozen = false,
  call,
}: {
  ticker: string;
  onTicker: (v: string) => void;
  /**
   * What the editor knows about the symbol in the field. The editor owns the
   * lookup because the step's forward button reads it too; the panel only
   * shows it.
   */
  lookup?: SymbolLookup;
  onRetryLookup?: () => void;
  /** Null until chosen. Pressing the chosen one again clears it. */
  direction: Direction | null;
  onDirection: (v: Direction | null) => void;
  frozen?: boolean;
  /** Present on a Call: its timeframe and its optional reason. */
  call?: {
    timeframe: CallTimeframe | null;
    onTimeframe: (v: CallTimeframe | null) => void;
    reason: string;
    onReason: (v: string) => void;
    maxReason: number;
  };
}) {
  const title = call ? "Make your call" : "Your stance";
  const accent = call ? "call" : "stance";
  if (frozen) {
    return (
      <Band block className="band-flush" title={title} accent={accent}>
        {ticker.trim() ? (
          <>
            <p className="num text-title font-semibold">
              {ticker.trim().toUpperCase()}
              {direction ? <span className="ml-2 capitalize">{direction}</span> : null}
              {call?.timeframe ? (
                <span className="ml-2 text-text-mute">· {callTimeframeLabel(call.timeframe)}</span>
              ) : null}
            </p>
            <p className="mt-1 text-ticker leading-relaxed text-text-mute">
              Set when this was published. It cannot change.
            </p>
          </>
        ) : (
          <p className="text-ticker leading-relaxed text-text-mute">
            This went out without a stance, and one cannot be added now.
          </p>
        )}
      </Band>
    );
  }

  const arrow: Record<Direction, string> = { long: "▲ Long", short: "▼ Short", hold: "Hold" };
  return (
    <Band block className="band-flush" title={title} accent={accent}>
      <label className="block text-ticker font-medium text-text-mute">
        {call ? "Stock" : "Ticker"}
        <input
          value={ticker}
          onChange={(e) => onTicker(e.target.value.toUpperCase())}
          aria-invalid={lookup.status === "missing" || undefined}
          className={cn(
            inputClass,
            "num mt-1 text-title",
            lookup.status === "missing" && "border-[var(--error)]",
          )}
          placeholder="NVDA"
        />
      </label>

      <SymbolStatus lookup={lookup} onRetry={onRetryLookup} />

      <div className="mt-4 grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Direction">
        {(["long", "short", "hold"] as Direction[]).map((d) => (
          <button
            key={d}
            type="button"
            role="radio"
            aria-checked={direction === d}
            onClick={() => onDirection(direction === d ? null : d)}
            className={cn(
              "focus-ring rounded-button py-3 text-body font-semibold transition-colors",
              direction === d
                ? "bg-[var(--ink)] text-[var(--paper)]"
                : "bg-surface-2 text-text hover:bg-border",
            )}
          >
            {arrow[d]}
          </button>
        ))}
      </div>
      {call ? (
        <>
          <p className="mt-5 text-ticker font-medium text-text-mute">Timeframe</p>
          <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Timeframe">
            {CALL_TIMEFRAMES.map((t) => (
              <button
                key={t.key}
                type="button"
                role="radio"
                aria-checked={call.timeframe === t.key}
                onClick={() => call.onTimeframe(call.timeframe === t.key ? null : t.key)}
                className={cn(
                  "focus-ring rounded-button px-4 py-2 text-body font-semibold transition-colors",
                  call.timeframe === t.key
                    ? "bg-[var(--ink)] text-[var(--paper)]"
                    : "bg-surface-2 text-text hover:bg-border",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <label className="mt-5 block text-ticker font-medium text-text-mute">
            Why, in a line (optional)
            <textarea
              value={call.reason}
              onChange={(e) => call.onReason(e.target.value)}
              rows={2}
              className={cn(inputClass, "user-copy mt-1 resize-none bg-surface-2 text-body leading-snug")}
              placeholder="HBM is sold out through next year."
            />
          </label>
          <p
            className={cn(
              "num mt-1 text-right text-ticker",
              call.reason.length > call.maxReason ? "text-[var(--error)]" : "text-text-mute",
            )}
          >
            {call.reason.length} / {call.maxReason}
          </p>
        </>
      ) : null}
      <p className="mt-3 text-ticker text-text-mute">Can&apos;t change after you publish.</p>
    </Band>
  );
}

/**
 * The publish screen's settings (FRONTEND.md 6.2): who can read it, and the
 * disclosures, in one block. Every type is free or premium (Bar, 2026-12-21);
 * a draft still carrying the old one-time unlock keeps that choice in view so
 * nothing is changed under it. The button is `<PublishButton>`, set beside
 * the preview.
 */
export function PublishPanel({
  ticker,
  access,
  onAccess,
  price,
  onPrice,
  membersIncluded,
  onMembersIncluded,
  minPlanRank,
  onMinPlanRank,
  requiredPerks,
  onRequiredPerks,
  plans,
  disclosure,
  onDisclosure,
}: {
  /** The stance's ticker, named in the position disclosure. */
  ticker: string;
  access: AccessType;
  onAccess: (v: AccessType) => void;
  price: number;
  onPrice: (v: number) => void;
  membersIncluded: boolean;
  onMembersIncluded: (v: boolean) => void;
  minPlanRank: number;
  onMinPlanRank: (v: number) => void;
  requiredPerks: string[];
  onRequiredPerks: (v: string[]) => void;
  plans: Plan[];
  disclosure: DisclosureState;
  onDisclosure: (d: DisclosureState) => void;
}) {
  const choices: { key: AccessType; label: string }[] = [
    { key: "free", label: "Free" },
    { key: "subscribers", label: "Premium" },
  ];
  if (access === "paid") choices.push({ key: "paid", label: "One-time unlock" });
  return (
    <Band block className="band-flush" title="Who can read it" accent="read it">
      <div role="radiogroup" aria-label="Who can read it" className={cn("grid gap-3", choices.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}>
        {choices.map((a) => (
          <label
            key={a.key}
            className={cn(
              "flex cursor-pointer items-center gap-2.5 rounded-field px-3.5 py-3 text-body font-semibold transition-colors",
              access === a.key
                ? "border-2 border-[var(--ink)] bg-surface"
                : "border border-border bg-surface hover:border-border-strong",
            )}
          >
            <input
              type="radio"
              name="access"
              checked={access === a.key}
              onChange={() => onAccess(a.key)}
              className="accent-[var(--ink)]"
            />
            {a.label}
          </label>
        ))}
      </div>
      {access === "paid" && (
        <>
          <label className="mt-3 block text-ticker font-medium text-text-mute">
            Price (you keep 90%)
            <div className="relative mt-1">
              <span className="num pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-body text-text-mute">
                $
              </span>
              <input
                type="number"
                min={1}
                value={price}
                onChange={(e) => onPrice(Number(e.target.value))}
                className={cn(inputClass, "num pl-7")}
              />
            </div>
          </label>
          <label className="mt-2.5 flex cursor-pointer items-start gap-2 text-body">
            <input
              type="checkbox"
              checked={membersIncluded}
              onChange={(e) => onMembersIncluded(e.target.checked)}
              className="mt-0.5 accent-[var(--ink)]"
            />
            <span className="font-medium">Members can open this without paying</span>
          </label>
        </>
      )}
      {access === "subscribers" && (
        <>
          <PlanTierSelect plans={plans} value={minPlanRank} onChange={onMinPlanRank} />
          <PerkAccessSelect plans={plans} value={requiredPerks} onChange={onRequiredPerks} />
        </>
      )}

      {/* The same grey well as the published disclosure, so the analyst fills
          in the panel their readers will see. */}
      <section className="mt-4 rounded-inner bg-surface-2 p-4" aria-label="Disclosures">
        <h3 className="mb-3 text-body font-semibold text-text">Disclosure</h3>
        <div className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-3">
            <span id="disc-position" className="text-ticker leading-snug text-text">
              Do you hold a position in {ticker.trim() ? ticker : "this ticker"}
              ?
            </span>
            <YesNo
              idBase="disc-position"
              value={disclosure.positionHeld}
              onChange={(v) => onDisclosure({ ...disclosure, positionHeld: v })}
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <span id="disc-comp" className="text-ticker leading-snug text-text">
              Is any compensation tied to this publication?
            </span>
            <YesNo
              idBase="disc-comp"
              value={disclosure.compTied}
              onChange={(v) => onDisclosure({ ...disclosure, compTied: v })}
            />
          </div>

          {disclosure.compTied === true && (
            <input
              value={disclosure.compDetail}
              onChange={(e) =>
                onDisclosure({ ...disclosure, compDetail: e.target.value })
              }
              className={cn(inputClass, "text-ticker")}
              placeholder="Describe the arrangement (shown to readers)"
              maxLength={500}
            />
          )}

          <label className="flex items-start gap-2.5 text-ticker leading-snug text-text">
            <input
              type="checkbox"
              checked={disclosure.viewsCertified}
              onChange={(e) =>
                onDisclosure({
                  ...disclosure,
                  viewsCertified: e.target.checked,
                })
              }
              className="mt-0.5 accent-[var(--accent)]"
            />
            I certify these are my own views and the analysis is my own work.
          </label>
        </div>
      </section>

    </Band>
  );
}

/** The one coral button on the publish screen, and why it cannot go yet. */
export function PublishButton({
  label,
  disabledReason,
  onPublish,
  pending,
  busyLabel,
  error,
}: {
  label: string;
  disabledReason: string | null;
  onPublish: () => void;
  pending: boolean;
  /** What publishing is doing right now ("Capturing charts...", an upload's progress). */
  busyLabel?: string | null;
  error: string | null;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Button variant="coral" size="lg" disabled={pending || disabledReason != null} onClick={onPublish}>
        {pending ? (busyLabel ?? "Publishing...") : label}
      </Button>
      {disabledReason && <p className="text-center text-ticker text-text-mute">{disabledReason}</p>}
      {error && <p className="text-body text-[var(--error)]">{error}</p>}
    </div>
  );
}
