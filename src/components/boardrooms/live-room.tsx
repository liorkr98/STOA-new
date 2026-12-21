"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Avatar } from "@/components/ui/avatar";
import { boardroomAuthorsAction, liveMessageAction } from "@/app/actions/boardrooms";
import type { ChatAuthor } from "@/lib/communities/chat";
import type { BoardroomMessage, LiveNight } from "@/lib/db/boardrooms";
import { Attachment } from "./attachment";
import { LiveStateButton } from "./live-controls";
import { MessageBox } from "./message-box";
import { ReportButton } from "./report-button";

function merge(list: BoardroomMessage[], incoming: BoardroomMessage[]): BoardroomMessage[] {
  const byId = new Map(list.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, { ...byId.get(m.id), ...m });
  return [...byId.values()].filter((m) => !m.removed_at).sort((a, b) => a.created_at.localeCompare(b.created_at));
}

/**
 * A live night: the one open chat in a Boardroom, for a set time. It updates
 * as people write, and closes for good when the creator ends it.
 */
export function LiveRoom({
  slug,
  initialLive,
  creatorId,
  initialMessages,
  initialAuthors,
  meId,
  isOwner,
  isStaff,
  canWrite,
  blockedReason,
}: {
  slug: string;
  initialLive: LiveNight;
  creatorId: string;
  initialMessages: BoardroomMessage[];
  initialAuthors: ChatAuthor[];
  meId: string | null;
  isOwner: boolean;
  isStaff: boolean;
  canWrite: boolean;
  blockedReason: string | null;
}) {
  const [live, setLive] = useState(initialLive);
  const [messages, setMessages] = useState(initialMessages);
  const [authors, setAuthors] = useState(() => new Map(initialAuthors.map((a) => [a.id, a])));
  const asked = useRef(new Set(initialAuthors.map((a) => a.id)));
  const listRef = useRef<HTMLOListElement>(null);
  const stick = useRef(true);
  const ended = Boolean(live.ended_at);

  const learn = useCallback((rows: BoardroomMessage[]) => {
    const missing = [...new Set(rows.map((r) => r.author_id).filter((id): id is string => Boolean(id) && !asked.current.has(id as string)))];
    if (missing.length === 0) return;
    missing.forEach((id) => asked.current.add(id));
    boardroomAuthorsAction(missing).then((found) =>
      setAuthors((prev) => {
        const next = new Map(prev);
        for (const a of found) next.set(a.id, a);
        return next;
      }),
    );
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const sub = supabase
      .channel(`boardroom-live:${initialLive.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_messages", filter: `live_id=eq.${initialLive.id}` },
        (payload) => {
          const row = payload.new as BoardroomMessage | undefined;
          if (!row?.id) return;
          setMessages((prev) => merge(prev, [row]));
          learn([row]);
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "community_lives", filter: `id=eq.${initialLive.id}` },
        (payload) => {
          const row = payload.new as LiveNight | undefined;
          if (row?.id) setLive((prev) => ({ ...prev, ...row }));
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(sub);
    };
  }, [initialLive.id, learn]);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const shown = messages.filter((m) => !m.held_at || isStaff || m.author_id === meId);

  return (
    <section aria-label="Live chat" className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-border pb-3">
        {ended ? (
          <p className="t-meta flex-1">This live night has ended. What was said stays here.</p>
        ) : (
          <p className="t-meta flex flex-1 items-center gap-2">
            <span aria-hidden className="h-2 w-2 rounded-full bg-coral" />
            Live now{live.members_only ? " · members only" : ""}
          </p>
        )}
        {isOwner && !ended && <LiveStateButton slug={slug} liveId={live.id} state="end" />}
      </div>

      <ol
        ref={listRef}
        onScroll={() => {
          const el = listRef.current;
          if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        aria-live="polite"
        className="flex min-h-[50vh] flex-1 flex-col gap-4 overflow-y-auto py-4"
      >
        {shown.length === 0 && <li className="t-meta">{ended ? "Nobody wrote anything." : "Say hello to start it off."}</li>}
        {shown.map((m) => {
          const a = m.author_id ? authors.get(m.author_id) : null;
          const isCreator = m.author_id === creatorId;
          return (
            <li key={m.id} className="flex gap-3">
              <Avatar src={a?.avatarUrl} name={a?.name ?? "Member"} size={32} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 text-ticker">
                  <span className="font-semibold">{a?.name ?? "Member"}</span>
                  {isCreator && <span className="font-semibold text-coral">Creator</span>}
                  <time dateTime={m.created_at} className="text-text-mute" suppressHydrationWarning>
                    {new Date(m.created_at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}
                  </time>
                  {m.held_at && (
                    <span className="inline-flex items-center gap-1 text-text-mute">
                      <Clock size={12} aria-hidden />
                      Waiting for a moderator
                    </span>
                  )}
                </p>
                {m.hidden_at ? (
                  <p className="mt-0.5 text-body italic text-text-mute">Hidden by a moderator</p>
                ) : (
                  <>
                    {m.body && <p className="mt-0.5 whitespace-pre-line break-words text-body">{m.body}</p>}
                    <Attachment message={m} />
                    {meId && m.author_id !== meId && !ended && (
                      <div className="mt-1">
                        <ReportButton messageId={m.id} communityId={m.community_id} />
                      </div>
                    )}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {!ended && (
        <div className="sticky bottom-[calc(var(--tab-h)+8px)] rounded-panel border border-border bg-paper p-3 md:bottom-4">
          {canWrite ? (
            <MessageBox
              placeholder="Say something"
              label="Your message"
              maxLength={1000}
              send={(body, attach) => liveMessageAction({ liveId: live.id, body, attach })}
              onSent={(m) => setMessages((prev) => merge(prev, [m]))}
            />
          ) : (
            <p className="t-meta">{blockedReason}</p>
          )}
        </div>
      )}
    </section>
  );
}
