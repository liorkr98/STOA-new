"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Lock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/design/cn";
import {
  addChannelAction,
  saveRulesAction,
  setChannelEnabledAction,
  updateCommunityAction,
} from "@/app/actions/community-admin";
import type { ChannelKind, CommunityChannel, JoinPolicy } from "@/lib/db/communities";
import { Field, fieldClass, JoinPolicyPicker, RulesEditor, TagsInput, type RuleDraft } from "./fields";

function useSave() {
  const [pending, start] = useTransition();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  function run(fn: () => Promise<{ ok: boolean; error?: string }>, done = "Saved") {
    setNote(null);
    start(async () => {
      const res = await fn();
      setNote(res.ok ? { ok: true, text: done } : { ok: false, text: res.error ?? "That didn't work." });
    });
  }
  const noteEl = note && (
    <p role={note.ok ? "status" : "alert"} className={cn("t-meta inline-flex items-center gap-1", !note.ok && "text-error")}>
      {note.ok && <Check size={14} aria-hidden />}
      {note.text}
    </p>
  );
  return { pending, run, noteEl };
}

export function DetailsForm({
  slug,
  initial,
}: {
  slug: string;
  initial: { name: string; about: string; tags: string[]; joinPolicy: JoinPolicy };
}) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [address, setAddress] = useState(slug);
  const [about, setAbout] = useState(initial.about);
  const [tags, setTags] = useState(initial.tags);
  const [policy, setPolicy] = useState(initial.joinPolicy);
  const { pending, run, noteEl } = useSave();

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const res = await updateCommunityAction(slug, { name, about, tags, joinPolicy: policy, slug: address });
          if (res.ok && res.slug !== slug) router.replace(`/communities/${res.slug}/settings`);
          return res;
        });
      }}
    >
      <Field label="Name">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={cn(fieldClass, "h-10")} />
      </Field>
      <Field label="Address" hint={`Its link: /communities/${address}`}>
        <input value={address} onChange={(e) => setAddress(e.target.value.toLowerCase())} maxLength={40} className={cn(fieldClass, "h-10")} />
      </Field>
      <Field label="About">
        <textarea value={about} onChange={(e) => setAbout(e.target.value)} maxLength={500} rows={3} className={cn(fieldClass, "resize-y py-2")} />
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-body font-semibold">Tags</span>
        <TagsInput value={tags} onChange={setTags} />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-body font-semibold">Who can join</span>
        <JoinPolicyPicker value={policy} onChange={setPolicy} />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving" : "Save"}</Button>
        {noteEl}
      </div>
    </form>
  );
}

export function RulesForm({ slug, initial }: { slug: string; initial: RuleDraft[] }) {
  const [rules, setRules] = useState(initial);
  const { pending, run, noteEl } = useSave();
  return (
    <div className="flex flex-col gap-4">
      <RulesEditor value={rules} onChange={setRules} />
      <div className="flex items-center gap-3">
        <Button onClick={() => run(() => saveRulesAction(slug, rules))} disabled={pending}>
          {pending ? "Saving" : "Save rules"}
        </Button>
        {noteEl}
      </div>
    </div>
  );
}

export interface ChannelOffer {
  kind: ChannelKind;
  label: string;
  hint: string;
  needs: number;
  unlocked: boolean;
  existing: CommunityChannel | null;
}

/** Built-in channels, each with the size that opens it. */
export function ChannelsForm({
  slug,
  offers,
  tickerRooms,
  tickerUnlocked,
  customChannels,
  customUnlocked,
  memberCount,
}: {
  slug: string;
  offers: ChannelOffer[];
  tickerRooms: CommunityChannel[];
  tickerUnlocked: boolean;
  customChannels: CommunityChannel[];
  customUnlocked: boolean;
  memberCount: number;
}) {
  const router = useRouter();
  const { pending, run, noteEl } = useSave();
  const [ticker, setTicker] = useState("");
  const [custom, setCustom] = useState("");

  function act(fn: () => Promise<{ ok: boolean; error?: string }>, done: string) {
    run(async () => {
      const res = await fn();
      if (res.ok) router.refresh();
      return res;
    }, done);
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col divide-y divide-border rounded-panel border border-border bg-surface">
        {offers.map((o) => (
          <li key={o.kind} className="flex items-center gap-4 p-4">
            <div className="min-w-0 flex-1">
              <p className="text-body font-semibold">#{o.label}</p>
              <p className="t-meta">{o.hint}</p>
            </div>
            {!o.unlocked ? (
              <span className="t-meta inline-flex shrink-0 items-center gap-1">
                <Lock size={13} aria-hidden />
                {(o.needs - memberCount).toLocaleString("en-US")} more members
              </span>
            ) : o.kind === "general" ? (
              <span className="t-meta shrink-0">Always on</span>
            ) : o.existing ? (
              <Toggle
                on={o.existing.enabled}
                label={`#${o.label}`}
                disabled={pending}
                onChange={(on) => act(() => setChannelEnabledAction(slug, o.existing!.id, on), on ? "Channel on" : "Channel off")}
              />
            ) : (
              <Button size="sm" variant="ghost" disabled={pending} onClick={() => act(() => addChannelAction(slug, { kind: o.kind }), "Channel added")}>
                <Plus size={14} aria-hidden />
                Add
              </Button>
            )}
          </li>
        ))}
      </ul>

      <div className="rounded-panel border border-border bg-surface p-4">
        <p className="text-body font-semibold">Ticker rooms</p>
        <p className="t-meta">One room per stock, for talk about that company only.</p>
        {tickerUnlocked ? (
          <>
            {tickerRooms.length > 0 && (
              <ul className="mt-3 flex flex-col gap-2">
                {tickerRooms.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3">
                    <span className="t-ticker text-body">{c.ticker}</span>
                    <Toggle on={c.enabled} label={c.ticker ?? ""} disabled={pending} onChange={(on) => act(() => setChannelEnabledAction(slug, c.id, on), on ? "Room on" : "Room off")} />
                  </li>
                ))}
              </ul>
            )}
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                act(() => addChannelAction(slug, { kind: "ticker", ticker }), "Room added");
                setTicker("");
              }}
            >
              <input value={ticker} onChange={(e) => setTicker(e.target.value.toUpperCase())} placeholder="Ticker, like NVDA" aria-label="New ticker room" className={cn(fieldClass, "t-ticker h-9 max-w-48")} />
              <Button size="sm" type="submit" disabled={pending || !ticker.trim()}>Add room</Button>
            </form>
          </>
        ) : (
          <p className="t-meta mt-2 inline-flex items-center gap-1">
            <Lock size={13} aria-hidden />
            Opens at 500 members
          </p>
        )}
      </div>

      <div className="rounded-panel border border-border bg-surface p-4">
        <p className="text-body font-semibold">Your own channels</p>
        <p className="t-meta">Name a channel for anything else your community needs.</p>
        {customUnlocked ? (
          <>
            {customChannels.length > 0 && (
              <ul className="mt-3 flex flex-col gap-2">
                {customChannels.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3">
                    <span className="text-body">#{c.name}</span>
                    <Toggle on={c.enabled} label={c.name} disabled={pending} onChange={(on) => act(() => setChannelEnabledAction(slug, c.id, on), on ? "Channel on" : "Channel off")} />
                  </li>
                ))}
              </ul>
            )}
            <form
              className="mt-3 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                act(() => addChannelAction(slug, { kind: "custom", name: custom }), "Channel added");
                setCustom("");
              }}
            >
              <input value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={40} placeholder="Channel name" aria-label="New channel name" className={cn(fieldClass, "h-9 max-w-60")} />
              <Button size="sm" type="submit" disabled={pending || custom.trim().length < 2}>Add channel</Button>
            </form>
          </>
        ) : (
          <p className="t-meta mt-2 inline-flex items-center gap-1">
            <Lock size={13} aria-hidden />
            Opens at 1,000 members
          </p>
        )}
      </div>
      {noteEl}
    </div>
  );
}

export function Toggle({ on, label, disabled, onChange }: { on: boolean; label: string; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={cn(
        "focus-ring relative h-6 w-10 shrink-0 rounded-button transition-colors disabled:opacity-50",
        on ? "bg-[var(--ink)]" : "bg-[var(--border-strong)]",
      )}
    >
      <span className={cn("absolute left-0.5 top-0.5 h-5 w-5 rounded-avatar bg-surface transition-transform duration-[var(--dur-1)] ease-[var(--ease-out)]", on && "translate-x-4")} />
    </button>
  );
}
