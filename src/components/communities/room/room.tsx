"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Hash, Info, Lock, Megaphone, Pin, Settings, ShieldCheck, Sparkles, Star, UsersRound, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/design/cn";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { chatAuthorsAction, chatPollsAction, olderMessagesAction } from "@/app/actions/communities";
import type { Poll } from "@/lib/db/polls";
import { buttonClass } from "@/components/ui/button";
import { MessageMenu } from "./message-menu";
import { composerState, mergeMessages, type ChatAuthor } from "@/lib/communities/chat";
import type { CommunityRule } from "@/lib/communities/rules";
import type { ChannelKind, CommunityChannel, CommunityMessage, CommunityRole } from "@/lib/db/communities";
import { Composer } from "./composer";
import { Message } from "./message";
import { RuleList } from "@/components/communities/join-button";
import { LeaveButton } from "@/components/communities/leave-button";

export interface RoomCommunity {
  id: string;
  slug: string;
  name: string;
  about: string;
  tags: string[];
  founding: boolean;
  memberCount: number;
}

const CHANNEL_ICON: Partial<Record<ChannelKind, typeof Hash>> = {
  announcements: Megaphone,
  lounge: Lock,
  best_of: Star,
  insights: Sparkles,
};

function channelLabel(c: CommunityChannel) {
  return c.ticker ?? c.name;
}

function dayOf(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
}

/**
 * Inside a community: the channel list, the live chat and a hideable About
 * panel (closed by default). New messages arrive over Supabase Realtime, which
 * applies the same row level security as a read.
 */
export function Room({
  community,
  channels,
  channel,
  me,
  initialMessages,
  initialAuthors,
  staff,
  pinned,
  bestOf,
  stoaRules,
  ownRules,
  pinnedIds,
  polls: initialPolls,
  bestOfOpen,
  canPoll,
}: {
  community: RoomCommunity;
  channels: CommunityChannel[];
  channel: CommunityChannel;
  me: { id: string; role: CommunityRole; mutedUntil: string | null };
  initialMessages: CommunityMessage[];
  initialAuthors: ChatAuthor[];
  staff: Record<string, CommunityRole>;
  pinned: CommunityMessage[];
  bestOf: (CommunityMessage & { topic: string | null })[] | null;
  stoaRules: readonly CommunityRule[];
  ownRules: CommunityRule[];
  pinnedIds: string[];
  polls: Poll[];
  bestOfOpen: boolean;
  canPoll: boolean;
}) {
  const [pinnedSet, setPinnedSet] = useState(() => new Set(pinnedIds));
  const [polls, setPolls] = useState(() => new Map(initialPolls.map((p) => [p.id, p])));
  const askedPolls = useRef(new Set<string>());
  const [messages, setMessages] = useState(() => mergeMessages([], initialMessages));
  const [authors, setAuthors] = useState(() => new Map(initialAuthors.map((a) => [a.id, a])));
  const [aboutOpen, setAboutOpen] = useState(false);
  const [noMore, setNoMore] = useState(initialMessages.length < 50);
  const [loadingOlder, startOlder] = useTransition();
  const listRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const asked = useRef(new Set<string>());

  const learnAuthors = useCallback(
    (ms: CommunityMessage[]) => {
      const missing = [
        ...new Set(ms.map((m) => m.author_id).filter((id): id is string => Boolean(id) && !authors.has(id!) && !asked.current.has(id!))),
      ];
      if (missing.length === 0) return;
      missing.forEach((id) => asked.current.add(id));
      chatAuthorsAction(missing).then((found) =>
        setAuthors((prev) => {
          const next = new Map(prev);
          for (const a of found) next.set(a.id, a);
          return next;
        }),
      );
    },
    [authors],
  );

  const learnPolls = useCallback(
    (ms: CommunityMessage[]) => {
      const missing = [
        ...new Set(ms.map((m) => m.poll_id).filter((id): id is string => Boolean(id) && !polls.has(id!) && !askedPolls.current.has(id!))),
      ];
      if (missing.length === 0) return;
      missing.forEach((id) => askedPolls.current.add(id));
      chatPollsAction(missing).then((found) =>
        setPolls((prev) => {
          const next = new Map(prev);
          for (const p of found) next.set(p.id, p);
          return next;
        }),
      );
    },
    [polls],
  );

  useEffect(() => {
    const supabase = createClient();
    const sub = supabase
      .channel(`community-room:${channel.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_messages", filter: `channel_id=eq.${channel.id}` },
        (payload) => {
          const row = payload.new as CommunityMessage | undefined;
          if (!row?.id) return;
          if (row.removed_at) {
            setMessages((prev) => prev.filter((m) => m.id !== row.id));
            return;
          }
          setMessages((prev) => mergeMessages(prev, [row]));
          learnAuthors([row]);
          learnPolls([row]);
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(sub);
    };
  }, [channel.id, learnAuthors, learnPolls]);

  useLayoutEffect(() => {
    const el = listRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  function onScroll() {
    const el = listRef.current;
    if (!el) return;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  }

  function loadOlder() {
    const oldest = messages[0];
    if (!oldest) return;
    startOlder(async () => {
      const older = await olderMessagesAction(channel.id, oldest.created_at);
      if (older.length < 50) setNoMore(true);
      stickToBottom.current = false;
      setMessages((prev) => mergeMessages(prev, older));
      learnAuthors(older);
      learnPolls(older);
    });
  }

  const composer = composerState(channel, me.role, me.mutedUntil);
  const visible = useMemo(() => messages.filter((m) => !m.held_at || m.author_id === me.id || me.role !== "member"), [messages, me]);

  return (
    <div className="flex h-full min-h-0 gap-0 md:gap-6">
      <ChannelRail community={community} channels={channels} activeId={channel.id} />

      <section className="flex min-h-0 min-w-0 flex-1 flex-col" aria-label={`#${channelLabel(channel)}`}>
        <header className="flex items-center gap-3 border-b border-border pb-3">
          <div className="min-w-0 flex-1">
            <p className="t-meta truncate md:hidden">{community.name}</p>
            <h1 className="t-title flex items-center gap-1.5 truncate">
              <Hash size={18} aria-hidden className="text-text-mute" />
              {channel.ticker ? <span className="t-ticker">{channel.ticker}</span> : channel.name}
            </h1>
          </div>
          {me.role !== "member" && (
            <Link
              href={`/communities/${community.slug}/moderation`}
              className={buttonClass("plain", "sm")}
              aria-label="Moderation"
              title="Moderation"
            >
              <ShieldCheck size={16} aria-hidden />
            </Link>
          )}
          {me.role === "owner" && (
            <Link href={`/communities/${community.slug}/settings`} className={buttonClass("plain", "sm")} aria-label="Settings" title="Settings">
              <Settings size={16} aria-hidden />
            </Link>
          )}
          <Button variant={aboutOpen ? "ink" : "ghost"} size="sm" onClick={() => setAboutOpen((o) => !o)} aria-expanded={aboutOpen}>
            <Info size={15} aria-hidden />
            About
          </Button>
        </header>

        <MobileChannels channels={channels} activeId={channel.id} slug={community.slug} />

        <div ref={listRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto py-3">
          {bestOf ? (
            <BestOfList items={bestOf} authors={authors} staff={staff} meId={me.id} />
          ) : (
            <>
              {!noMore && messages.length > 0 && (
                <div className="flex justify-center pb-2">
                  <Button variant="plain" size="sm" onClick={loadOlder} disabled={loadingOlder}>
                    {loadingOlder ? "Loading" : "Load earlier messages"}
                  </Button>
                </div>
              )}
              {visible.length === 0 ? (
                <p className="t-meta py-10 text-center">No messages yet. Say hello.</p>
              ) : (
                <ol className="flex flex-col">
                  {visible.map((m, i) => {
                    const newDay = i === 0 || dayOf(visible[i - 1].created_at) !== dayOf(m.created_at);
                    return (
                      <DayBlock key={m.id} day={newDay ? dayOf(m.created_at) : null}>
                        <Message
                          message={m}
                          author={m.author_id ? authors.get(m.author_id) ?? null : null}
                          role={m.author_id ? staff[m.author_id] ?? null : null}
                          mine={m.author_id === me.id}
                          poll={m.poll_id ? polls.get(m.poll_id) ?? null : null}
                          pinned={pinnedSet.has(m.id)}
                          menu={
                            <MessageMenu
                              slug={community.slug}
                              message={m}
                              myRole={me.role}
                              meId={me.id}
                              authorRole={m.author_id ? staff[m.author_id] ?? null : null}
                              pinned={pinnedSet.has(m.id)}
                              bestOfOpen={bestOfOpen}
                              onChanged={(c) => {
                                if (c.pinned !== undefined)
                                  setPinnedSet((prev) => {
                                    const next = new Set(prev);
                                    if (c.pinned) next.add(m.id);
                                    else next.delete(m.id);
                                    return next;
                                  });
                                if (c.removed) setMessages((prev) => prev.filter((x) => x.id !== m.id));
                                if (c.hidden !== undefined)
                                  setMessages((prev) =>
                                    prev.map((x) => (x.id === m.id ? { ...x, hidden_at: c.hidden ? new Date().toISOString() : null } : x)),
                                  );
                              }}
                            />
                          }
                        />
                      </DayBlock>
                    );
                  })}
                </ol>
              )}
            </>
          )}
        </div>

        {composer.canPost ? (
          <Composer
            communityId={community.id}
            channelId={channel.id}
            channelName={channelLabel(channel)}
            canPoll={canPoll}
            onSent={(m) => {
              stickToBottom.current = true;
              setMessages((prev) => mergeMessages(prev, [m]));
            }}
          />
        ) : (
          <p className="t-meta border-t border-border pt-3 text-center">{composer.reason}</p>
        )}
      </section>

      {aboutOpen && (
        <AboutPanel
          community={community}
          pinned={pinned}
          authors={authors}
          role={me.role}
          stoaRules={stoaRules}
          ownRules={ownRules}
          onClose={() => setAboutOpen(false)}
        />
      )}
    </div>
  );
}

function DayBlock({ day, children }: { day: string | null; children: React.ReactNode }) {
  if (!day) return <>{children}</>;
  return (
    <>
      <li aria-hidden className="my-3 flex items-center gap-3 text-ticker text-text-mute">
        <span className="h-px flex-1 bg-border" />
        <span suppressHydrationWarning>{day}</span>
        <span className="h-px flex-1 bg-border" />
      </li>
      {children}
    </>
  );
}

function ChannelRail({ community, channels, activeId }: { community: RoomCommunity; channels: CommunityChannel[]; activeId: string }) {
  return (
    <nav aria-label="Channels" className="hidden w-60 shrink-0 flex-col border-r border-border pr-4 md:flex">
      <Link href="/communities" className="t-meta focus-ring rounded-button hover:text-text">
        Communities
      </Link>
      <p className="t-title mt-2 flex items-center gap-2">
        <span className="truncate">{community.name}</span>
        {community.founding && <Chip className="border-border-strong text-text">Founding</Chip>}
      </p>
      <p className="t-meta mt-1 inline-flex items-center gap-1">
        <UsersRound size={13} aria-hidden />
        {community.memberCount.toLocaleString("en-US")} members
      </p>
      <ul className="mt-5 flex flex-col gap-0.5 overflow-y-auto">
        {channels.map((c) => {
          const Icon = CHANNEL_ICON[c.kind] ?? Hash;
          const active = c.id === activeId;
          return (
            <li key={c.id}>
              <Link
                href={`/communities/${community.slug}?c=${c.id}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "focus-ring flex items-center gap-2 rounded-inner px-2.5 py-1.5 text-body transition-colors",
                  active ? "bg-surface-2 font-semibold text-text" : "text-text-mute hover:bg-surface-2 hover:text-text",
                )}
              >
                <Icon size={15} aria-hidden />
                <span className={cn("truncate", c.ticker && "t-ticker")}>{channelLabel(c)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function MobileChannels({ channels, activeId, slug }: { channels: CommunityChannel[]; activeId: string; slug: string }) {
  if (channels.length < 2) return null;
  return (
    <nav aria-label="Channels" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pt-3 md:hidden">
      {channels.map((c) => (
        <Link
          key={c.id}
          href={`/communities/${slug}?c=${c.id}`}
          aria-current={c.id === activeId ? "page" : undefined}
          className={cn(
            "focus-ring inline-flex shrink-0 items-center gap-1 rounded-button px-3 py-1 text-ticker font-semibold",
            c.id === activeId ? "bg-[var(--ink)] text-paper" : "bg-surface-2 text-text",
          )}
        >
          <Hash size={12} aria-hidden />
          <span className={cn(c.ticker && "t-ticker")}>{channelLabel(c)}</span>
        </Link>
      ))}
    </nav>
  );
}

function BestOfList({
  items,
  authors,
  staff,
  meId,
}: {
  items: (CommunityMessage & { topic: string | null })[];
  authors: Map<string, ChatAuthor>;
  staff: Record<string, CommunityRole>;
  meId: string;
}) {
  if (items.length === 0) return <p className="t-meta py-10 text-center">Nothing saved yet. The creator and moderators save the best messages here.</p>;
  return (
    <ol className="flex flex-col gap-2">
      {items.map((m) => (
        <li key={m.id} className="rounded-panel border border-border bg-surface px-3 py-1">
          {m.topic && <Chip className="mt-2">{m.topic}</Chip>}
          <ol>
            <Message
              message={m}
              author={m.author_id ? authors.get(m.author_id) ?? null : null}
              role={m.author_id ? staff[m.author_id] ?? null : null}
              mine={m.author_id === meId}
            />
          </ol>
        </li>
      ))}
    </ol>
  );
}

function AboutPanel({
  community,
  pinned,
  authors,
  role,
  stoaRules,
  ownRules,
  onClose,
}: {
  community: RoomCommunity;
  pinned: CommunityMessage[];
  authors: Map<string, ChatAuthor>;
  role: CommunityRole;
  stoaRules: readonly CommunityRule[];
  ownRules: CommunityRule[];
  onClose: () => void;
}) {
  return (
    <aside
      aria-label="About this community"
      className="fixed inset-x-0 bottom-0 top-[var(--nav-h)] z-30 flex flex-col overflow-y-auto bg-paper p-5 md:static md:z-auto md:w-80 md:shrink-0 md:border-l md:border-border md:p-0 md:pl-5"
    >
      <div className="flex items-center justify-between">
        <h2 className="t-title">About</h2>
        <button type="button" onClick={onClose} className="tap-target focus-ring rounded-chip text-text-mute hover:text-text" aria-label="Close About">
          <X size={18} />
        </button>
      </div>
      {community.about && <p className="t-body mt-2 text-text">{community.about}</p>}
      {community.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {community.tags.map((t) => (
            <Chip key={t}>{t}</Chip>
          ))}
        </div>
      )}

      <h3 className="t-meta mt-6 flex items-center gap-1.5 font-semibold text-text">
        <Pin size={14} aria-hidden />
        Pinned
      </h3>
      {pinned.length === 0 ? (
        <p className="t-meta mt-1">Nothing pinned yet.</p>
      ) : (
        <ul className="mt-2 flex flex-col gap-2">
          {pinned.map((m) => (
            <li key={m.id} className="rounded-inner bg-surface-2 p-3">
              <p className="t-meta font-semibold text-text">{(m.author_id && authors.get(m.author_id)?.name) || "Member"}</p>
              <p className="mt-0.5 line-clamp-4 whitespace-pre-line text-body">{m.body}</p>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-6">
        <RuleList heading="Stoa's rules" rules={stoaRules} />
        {ownRules.length > 0 && <RuleList heading="The creator's rules" rules={ownRules} />}
      </div>

      {role !== "owner" && (
        <div className="mt-2 pb-4">
          <LeaveButton slug={community.slug} />
        </div>
      )}
    </aside>
  );
}
