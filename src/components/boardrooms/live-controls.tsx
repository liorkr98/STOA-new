"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createLiveAction, setLiveStateAction } from "@/app/actions/boardrooms";
import { fieldClass } from "@/components/communities/admin/fields";
import { cn } from "@/lib/design/cn";

/** The creator's way to open a live night now, or announce one for later. */
export function NewLiveNight({ slug }: { slug: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [membersOnly, setMembersOnly] = useState(false);
  const [when, setWhen] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function go(startNow: boolean) {
    setError(null);
    start(async () => {
      const res = await createLiveAction({
        slug,
        title,
        membersOnly,
        startNow,
        scheduledFor: startNow ? null : when ? new Date(when).toISOString() : null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setOpen(false);
      setTitle("");
      if (startNow) router.push(`/boardrooms/${slug}/live/${res.liveId}`);
      else router.refresh();
    });
  }

  if (!open) {
    return (
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
        Plan a live night
      </Button>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-inner bg-surface-2 p-4">
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={120}
        placeholder="What is it about? (e.g. NVDA earnings)"
        aria-label="Live night name"
        className={cn(fieldClass, "h-10")}
      />
      <input
        type="datetime-local"
        value={when}
        onChange={(e) => setWhen(e.target.value)}
        aria-label="When, if not now"
        className={cn(fieldClass, "h-10")}
      />
      <label className="inline-flex items-center gap-2 text-ticker">
        <input type="checkbox" checked={membersOnly} onChange={(e) => setMembersOnly(e.target.checked)} className="h-4 w-4 accent-[var(--ink)]" />
        Members only
      </label>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => go(true)} disabled={pending || title.trim().length < 2}>
          Start now
        </Button>
        <Button size="sm" variant="ghost" onClick={() => go(false)} disabled={pending || title.trim().length < 2 || !when}>
          Announce for later
        </Button>
        <Button size="sm" variant="plain" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
      {error && (
        <p role="alert" className="t-meta text-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Start an announced live night, or end the one that is on. */
export function LiveStateButton({ slug, liveId, state }: { slug: string; liveId: string; state: "start" | "end" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <Button
        size="sm"
        variant={state === "start" ? "ink" : "ghost"}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await setLiveStateAction(slug, liveId, state);
            if (!res.ok) setError(res.error);
            else if (state === "start") router.push(`/boardrooms/${slug}/live/${liveId}`);
            else router.refresh();
          })
        }
      >
        {state === "start" ? "Start it now" : "End the live night"}
      </Button>
      {error && (
        <span role="alert" className="t-meta text-error">
          {error}
        </span>
      )}
    </span>
  );
}
