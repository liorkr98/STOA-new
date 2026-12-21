"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/design/cn";
import { joinCommunityAction, type JoinResult } from "@/app/actions/communities";
import type { CommunityRule } from "@/lib/communities/rules";

const FAILED: Record<Exclude<JoinResult, { ok: true }>["reason"], string> = {
  signed_out: "Sign in to join.",
  subscribers: "This Boardroom is for the creator's subscribers.",
  removed: "You can't join this Boardroom again.",
  unavailable: "This Boardroom can't take new members right now.",
};

/**
 * Join: the rules come first. Stoa's rules, then the creator's, and the reader
 * accepts both before the join goes through.
 */
export function JoinButton({
  slug,
  communityName,
  stoaRules,
  ownRules,
  variant = "coral",
  label = "Join",
}: {
  slug: string;
  communityName: string;
  stoaRules: readonly CommunityRule[];
  ownRules: CommunityRule[];
  variant?: "coral" | "ink" | "ghost";
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function join() {
    setError(null);
    start(async () => {
      const res = await joinCommunityAction(slug, accepted);
      if (res.ok) {
        setOpen(false);
        router.refresh();
      } else {
        setError(FAILED[res.reason]);
      }
    });
  }

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { setOpen(next); if (!next) setError(null); }}>
      <Dialog.Trigger asChild>
        <Button variant={variant}>{label}</Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-[fade-in_var(--dur-3)_var(--ease-out)] data-[state=closed]:animate-[fade-out_var(--dur-2)_var(--ease-out)]" />
        <Dialog.Content
          className={cn(
            "fixed z-50 flex max-h-[88dvh] w-full flex-col border-border bg-surface focus:outline-none",
            "inset-x-0 bottom-0 rounded-t-panel border-t",
            "sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-panel sm:border",
            "data-[state=open]:animate-[sheet-in-y_var(--dur-3)_var(--ease-drawer)]",
            "data-[state=closed]:animate-[sheet-out-y_var(--dur-2)_var(--ease-out)]",
            "sm:data-[state=open]:animate-[modal-in_var(--dur-3)_var(--ease-out)]",
            "sm:data-[state=closed]:animate-[modal-out_var(--dur-2)_var(--ease-out)]",
          )}
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <div className="flex items-start justify-between gap-4 p-6 pb-3">
            <div>
              <Dialog.Title className="t-title">Before you join</Dialog.Title>
              <Dialog.Description className="t-meta mt-1">
                Everyone in {communityName} agrees to these rules.
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button className="tap-target rounded-chip text-text-mute transition-colors hover:text-text focus-ring" aria-label="Close">
                <X size={18} />
              </button>
            </Dialog.Close>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto px-6">
            <RuleList heading="Stoa's rules" rules={stoaRules} />
            {ownRules.length > 0 && <RuleList heading="The creator's rules" rules={ownRules} />}
          </div>

          <div className="flex flex-col gap-3 border-t border-border p-6 pt-4">
            <label className="flex cursor-pointer items-start gap-3 text-body">
              <input
                type="checkbox"
                checked={accepted}
                onChange={(e) => setAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[var(--ink)]"
              />
              <span>I agree to follow these rules</span>
            </label>
            {error && <p role="alert" className="t-meta text-error">{error}</p>}
            <Button variant="coral" disabled={!accepted || pending} onClick={join}>
              {pending ? "Joining" : "Join"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function RuleList({ heading, rules }: { heading: string; rules: readonly CommunityRule[] }) {
  return (
    <section className="mb-5">
      <h3 className="t-meta mb-2 font-semibold text-text">{heading}</h3>
      <ol className="flex flex-col gap-2">
        {rules.map((r, i) => (
          <li key={r.title} className="flex gap-3 rounded-inner bg-surface-2 p-3">
            <span className="t-meta w-4 shrink-0 font-semibold">{i + 1}</span>
            <span>
              <span className="block text-body font-semibold text-text">{r.title}</span>
              {r.body && <span className="block text-body text-text-mute">{r.body}</span>}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
