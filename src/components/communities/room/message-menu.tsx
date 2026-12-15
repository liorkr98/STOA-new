"use client";

import { useState, useTransition } from "react";
import * as Popover from "@radix-ui/react-popover";
import { Ellipsis } from "lucide-react";
import { cn } from "@/lib/design/cn";
import { bestOfAction, moderateAction, muteAction, pinAction, reportAction } from "@/app/actions/community-admin";
import type { CommunityMessage, CommunityRole } from "@/lib/db/communities";

/**
 * A message's actions. Everyone can report; the creator and moderators also
 * pin, hide, remove, save to Best of and mute the author.
 */
export function MessageMenu({
  slug,
  message,
  myRole,
  meId,
  authorRole,
  pinned,
  bestOfOpen,
  onChanged,
}: {
  slug: string;
  message: CommunityMessage;
  myRole: CommunityRole;
  meId: string;
  authorRole: CommunityRole | null;
  pinned: boolean;
  bestOfOpen: boolean;
  onChanged: (change: { pinned?: boolean; removed?: boolean; hidden?: boolean }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const staff = myRole !== "member";
  const mine = message.author_id === meId;
  const canMute = staff && !mine && message.author_id && authorRole !== "owner" && (myRole === "owner" || authorRole !== "mod");

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, done: string, change?: Parameters<typeof onChanged>[0]) {
    setNote(null);
    start(async () => {
      const res = await fn();
      if (res.ok) {
        if (change) onChanged(change);
        setNote(done);
        setTimeout(() => setOpen(false), 700);
      } else setNote(res.error ?? "That didn't work.");
    });
  }

  const items: { label: string; onSelect: () => void; show: boolean }[] = [
    { label: pinned ? "Unpin" : "Pin", show: staff && !message.held_at, onSelect: () => run(() => pinAction(slug, message.id, !pinned), pinned ? "Unpinned" : "Pinned", { pinned: !pinned }) },
    { label: "Save to Best of", show: staff && bestOfOpen && !message.held_at, onSelect: () => run(() => bestOfAction(slug, message.id, true), "Saved to Best of") },
    {
      label: message.hidden_at ? "Unhide" : "Hide",
      show: staff,
      onSelect: () => run(() => moderateAction(slug, message.id, message.hidden_at ? "unhide" : "hide"), message.hidden_at ? "Unhidden" : "Hidden", { hidden: !message.hidden_at }),
    },
    { label: "Remove", show: staff, onSelect: () => run(() => moderateAction(slug, message.id, "remove"), "Removed", { removed: true }) },
    {
      label: "Mute the author for 24 hours",
      show: Boolean(canMute),
      onSelect: () => run(() => muteAction(slug, message.community_id, message.author_id!, 24), "Muted for 24 hours"),
    },
    {
      label: "Report to moderators",
      show: !mine && !staff,
      onSelect: () => run(() => reportAction({ messageId: message.id, communityId: message.community_id, sentTo: "community" }), "Reported. Thanks."),
    },
    {
      label: "Report to Stoa",
      show: !mine,
      onSelect: () => run(() => reportAction({ messageId: message.id, communityId: message.community_id, sentTo: "stoa" }), "Sent to Stoa. Thanks."),
    },
  ];
  const shown = items.filter((i) => i.show);
  if (shown.length === 0) return null;

  return (
    <Popover.Root open={open} onOpenChange={(o) => { setOpen(o); if (!o) setNote(null); }}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label="Message actions"
          className={cn(
            "focus-ring flex h-7 w-7 items-center justify-center rounded-button bg-surface text-text-mute shadow-[inset_0_0_0_1px_var(--border)] hover:text-text",
            "opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 data-[state=open]:opacity-100 [@media(hover:none)]:opacity-100",
          )}
        >
          <Ellipsis size={15} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={4}
          className="z-50 w-60 rounded-panel border border-border bg-surface p-1.5 focus:outline-none"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          {note ? (
            <p role="status" className="t-meta px-2.5 py-2 text-text">{note}</p>
          ) : (
            <ul>
              {shown.map((i) => (
                <li key={i.label}>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={i.onSelect}
                    className="focus-ring w-full rounded-inner px-2.5 py-2 text-left text-body hover:bg-surface-2 disabled:opacity-50"
                  >
                    {i.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
