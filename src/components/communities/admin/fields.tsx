"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { cn } from "@/lib/design/cn";
import type { JoinPolicy } from "@/lib/db/communities";

export const fieldClass = "w-full rounded-field border border-border bg-surface px-3 text-body focus-ring";

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-body font-semibold">{label}</span>
      {children}
      {hint && <span className="t-meta">{hint}</span>}
    </label>
  );
}

/** The creator's own words for being found: up to 5 tags. */
export function TagsInput({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState("");
  function add() {
    const t = draft.trim().replace(/,$/, "").slice(0, 24);
    if (t && value.length < 5 && !value.some((v) => v.toLowerCase() === t.toLowerCase())) onChange([...value, t]);
    setDraft("");
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-1.5">
        {value.map((t) => (
          <Chip key={t} className="gap-1.5 text-text">
            {t}
            <button type="button" onClick={() => onChange(value.filter((v) => v !== t))} aria-label={`Remove ${t}`} className="focus-ring rounded-chip text-text-mute hover:text-text">
              <X size={12} />
            </button>
          </Chip>
        ))}
      </div>
      {value.length < 5 && (
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            }
          }}
          onBlur={add}
          placeholder="Add a tag and press Enter"
          aria-label="Add a tag"
          className={cn(fieldClass, "h-10")}
        />
      )}
    </div>
  );
}

export function JoinPolicyPicker({ value, onChange }: { value: JoinPolicy; onChange: (v: JoinPolicy) => void }) {
  const options: { v: JoinPolicy; label: string; hint: string }[] = [
    { v: "anyone", label: "Anyone on Stoa", hint: "Free to join. Members-only posts and live nights stay for your subscribers." },
    { v: "subscribers", label: "Subscribers only", hint: "Only people with an active subscription to you can join." },
  ];
  return (
    <div role="radiogroup" aria-label="Who can join" className="grid gap-2 sm:grid-cols-2">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={cn(
            "focus-ring flex flex-col gap-1 rounded-panel border p-4 text-left transition-colors",
            value === o.v ? "border-[var(--ink)] shadow-[inset_0_0_0_1px_var(--ink)]" : "border-border hover:border-border-strong",
          )}
        >
          <span className="text-body font-semibold">{o.label}</span>
          <span className="t-meta">{o.hint}</span>
        </button>
      ))}
    </div>
  );
}

export type RuleDraft = { title: string; body: string };

/** The creator's own rules, shown under Stoa's four before anyone joins. */
export function RulesEditor({ value, onChange }: { value: RuleDraft[]; onChange: (v: RuleDraft[]) => void }) {
  const set = (i: number, patch: Partial<RuleDraft>) => onChange(value.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <div className="flex flex-col gap-3">
      {value.map((r, i) => (
        <div key={i} className="flex gap-2 rounded-inner bg-surface-2 p-3">
          <span className="t-meta w-4 shrink-0 pt-2.5 font-semibold">{i + 1}</span>
          <div className="flex flex-1 flex-col gap-2">
            <input
              value={r.title}
              onChange={(e) => set(i, { title: e.target.value })}
              maxLength={120}
              placeholder="The rule, in a few words"
              aria-label={`Rule ${i + 1}`}
              className={cn(fieldClass, "h-10")}
            />
            <textarea
              value={r.body}
              onChange={(e) => set(i, { body: e.target.value })}
              maxLength={400}
              rows={2}
              placeholder="What it means (optional)"
              aria-label={`Rule ${i + 1} details`}
              className={cn(fieldClass, "resize-y py-2")}
            />
          </div>
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Remove rule ${i + 1}`} className="tap-target focus-ring self-start rounded-chip text-text-mute hover:text-text">
            <X size={16} />
          </button>
        </div>
      ))}
      {value.length < 20 && (
        <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => onChange([...value, { title: "", body: "" }])}>
          <Plus size={14} aria-hidden />
          Add a rule
        </Button>
      )}
    </div>
  );
}
