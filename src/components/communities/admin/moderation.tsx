"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Attachment } from "@/components/boardrooms/attachment";
import { moderateAction, muteAction, removeMemberAction, setRoleAction } from "@/app/actions/community-admin";
import type { ChatAuthor } from "@/lib/communities/chat";
import type { CommunityMember, CommunityMessage, CommunityRole } from "@/lib/db/communities";

const HELD_REASON: Record<string, string> = {
  pump: "Looks like pumping",
  link: "Suspicious link",
  advice: "Looks like personal advice",
  impersonation: "May be impersonating someone",
  new_account: "New account",
};

export interface QueueItem {
  message: CommunityMessage;
  why: string[];
}

function useAct() {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  function act(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    start(async () => {
      const res = await fn();
      if (res.ok) router.refresh();
      else setError(res.error ?? "That didn't work.");
    });
  }
  return { pending, act, error };
}

/** One held or reported message, shown in full so a moderator can judge it. */
function QueuedMessage({ message: m, author, role }: { message: CommunityMessage; author: ChatAuthor | null; role: CommunityRole | null }) {
  const name = author?.name ?? "Member";
  return (
    <div className="mt-3 flex gap-3">
      <Avatar src={author?.avatarUrl} name={name} size={32} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 text-ticker">
          <span className="font-semibold">{name}</span>
          {role === "owner" && <span className="font-semibold text-coral">Creator</span>}
          {role === "mod" && <span className="text-text-mute">Moderator</span>}
          <time dateTime={m.created_at} className="text-text-mute" suppressHydrationWarning>
            {new Date(m.created_at).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
          </time>
        </p>
        {m.body && <p className="mt-0.5 whitespace-pre-line break-words text-body">{m.body}</p>}
        <Attachment message={{ ...m, attachment: m.attachment ?? null }} />
      </div>
    </div>
  );
}

/** Messages the Guard bot held and messages members reported, oldest first. */
export function ReviewQueue({
  slug,
  items,
  authors,
  staff,
}: {
  slug: string;
  items: QueueItem[];
  authors: Record<string, ChatAuthor>;
  staff: Record<string, CommunityRole>;
}) {
  const { pending, act, error } = useAct();
  if (items.length === 0) return <p className="t-meta rounded-panel border border-dashed border-border bg-surface p-6 text-center">Nothing to review.</p>;
  return (
    <div className="flex flex-col gap-3">
      {error && <p role="alert" className="t-meta text-error">{error}</p>}
      {items.map(({ message: m, why }) => (
        <div key={m.id} className="rounded-panel border border-border bg-surface p-4">
          <div className="flex flex-wrap gap-1.5">
            {why.map((w) => (
              <Chip key={w}>{w}</Chip>
            ))}
            {m.held_reason && <Chip>{HELD_REASON[m.held_reason] ?? "Held by the Guard bot"}</Chip>}
          </div>
          <QueuedMessage message={m} author={m.author_id ? (authors[m.author_id] ?? null) : null} role={m.author_id ? (staff[m.author_id] ?? null) : null} />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => act(() => moderateAction(slug, m.id, "keep"))}>
              Keep
            </Button>
            <Button size="sm" variant="ghost" disabled={pending} onClick={() => act(() => moderateAction(slug, m.id, "hide"))}>
              Hide
            </Button>
            <Button size="sm" disabled={pending} onClick={() => act(() => moderateAction(slug, m.id, "remove"))}>
              Remove
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}

export function MembersList({
  slug,
  communityId,
  members,
  authors,
  myRole,
  meId,
}: {
  slug: string;
  communityId: string;
  members: CommunityMember[];
  authors: Record<string, ChatAuthor>;
  myRole: CommunityRole;
  meId: string;
}) {
  const { pending, act, error } = useAct();
  const [query, setQuery] = useState("");
  const [now] = useState(() => Date.now());
  const shown = members.filter((m) => (authors[m.user_id]?.name ?? "").toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <div className="flex flex-col gap-3">
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Find a member"
        aria-label="Find a member"
        className="h-10 w-full max-w-xs rounded-field border border-border bg-surface px-3 text-body focus-ring"
      />
      {error && <p role="alert" className="t-meta text-error">{error}</p>}
      <ul className="flex flex-col divide-y divide-border rounded-panel border border-border bg-surface">
        {shown.map((m) => {
          const a = authors[m.user_id];
          const name = a?.name ?? "Member";
          const muted = m.muted_until && Date.parse(m.muted_until) > now;
          const canTouch = m.user_id !== meId && m.role !== "owner" && (myRole === "owner" || m.role === "member");
          return (
            <li key={m.user_id} className="flex flex-wrap items-center gap-3 p-3">
              <Avatar src={a?.avatarUrl} name={name} size={32} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-semibold">{name}</p>
                <p className="t-meta">
                  {m.role === "owner" ? "Creator" : m.role === "mod" ? "Moderator" : "Member"}
                  {muted ? " · Muted" : ""}
                </p>
              </div>
              {canTouch && (
                <div className="flex flex-wrap gap-1.5">
                  {myRole === "owner" && (
                    <Button size="sm" variant="ghost" disabled={pending} onClick={() => act(() => setRoleAction(slug, communityId, m.user_id, m.role === "mod" ? "member" : "mod"))}>
                      {m.role === "mod" ? "Remove mod" : "Make mod"}
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => act(() => muteAction(slug, communityId, m.user_id, muted ? 0 : 24))}>
                    {muted ? "Unmute" : "Mute 24h"}
                  </Button>
                  <Button size="sm" variant="ghost" disabled={pending} onClick={() => act(() => removeMemberAction(slug, communityId, m.user_id))}>
                    Remove
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
