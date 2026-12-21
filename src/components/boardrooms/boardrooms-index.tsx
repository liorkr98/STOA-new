import Link from "next/link";
import { Lock, Search, UsersRound } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Band } from "@/components/ui/band";
import { buttonClass } from "@/components/ui/button";
import { cardClass } from "@/components/ui/card";
import { Chip, coralPill } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHead } from "@/components/ui/page-head";
import { cn } from "@/lib/design/cn";
import { sinceLabel } from "@/lib/today/format";
import type { ChatAuthor } from "@/lib/communities/chat";
import type { BoardroomMessage, LiveNight } from "@/lib/db/boardrooms";
import { postKindLabel } from "./post-card";

export interface RoomSummary {
  id: string;
  slug: string;
  name: string;
  founding: boolean;
  memberCount: number;
  tags: string[];
  creator: ChatAuthor | null;
  latest: BoardroomMessage | null;
  newPosts: number;
  joined: boolean;
}

export interface LiveSummary {
  live: LiveNight;
  room: RoomSummary;
}

function membersLabel(n: number): string {
  return n === 1 ? "1 member" : `${n.toLocaleString("en-US")} members`;
}

/**
 * Boardrooms, in Explore's place: the reader's own Boardrooms with what is new
 * in each, the live nights on right now, then Boardrooms worth joining shown
 * by their latest public post. No ranking of people: size is a member count.
 */
export function BoardroomsIndex({
  dateline,
  mine,
  live,
  found,
  tags,
  tag,
  query,
  openYours,
}: {
  dateline: string;
  mine: RoomSummary[];
  live: LiveSummary[];
  found: RoomSummary[];
  tags: string[];
  tag?: string;
  query?: string;
  openYours: { href: string; title: string; note: string; cta: string } | null;
}) {
  const filtered = Boolean(tag || query);
  const hrefWith = (t?: string) => {
    const sp = new URLSearchParams();
    if (t) sp.set("tag", t);
    if (query) sp.set("q", query);
    const s = sp.toString();
    return s ? `/boardrooms?${s}` : "/boardrooms";
  };

  return (
    <article className="mx-auto flex w-full max-w-[var(--w-wide)] flex-col gap-10 py-8 sm:py-12">
      <PageHead title="Boardrooms" sub={dateline} />

      {openYours && (
        <section className={cn(cardClass, "flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between")}>
          <div>
            <h2 className="t-title">{openYours.title}</h2>
            <p className="t-meta mt-1">{openYours.note}</p>
          </div>
          <Link href={openYours.href} className={buttonClass("ink", "md", "shrink-0")}>
            {openYours.cta}
          </Link>
        </section>
      )}

      {mine.length > 0 && (
        <Band title="Your Boardrooms" accent="Boardrooms" block className="band-flush">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((r) => (
              <li key={r.id} className="flex">
                <Link
                  href={`/boardrooms/${r.slug}`}
                  className="focus-ring flex w-full items-start gap-3 rounded-inner bg-surface-2 p-4 transition-colors hover:bg-border/60"
                >
                  <Avatar src={r.creator?.avatarUrl} name={r.creator?.name ?? "Creator"} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="t-title truncate">{r.name}</p>
                    <p className="t-meta mt-0.5 line-clamp-2">
                      {r.latest ? (r.latest.title ?? r.latest.body) : "No posts yet"}
                    </p>
                  </div>
                  {r.newPosts > 0 && <span className={coralPill}>{r.newPosts} new</span>}
                </Link>
              </li>
            ))}
          </ul>
        </Band>
      )}

      {live.length > 0 && (
        <Band title="Live right now" accent="Live" block className="band-flush">
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {live.map(({ live: l, room }) => (
              <li key={l.id} className="flex items-center gap-3 rounded-inner bg-surface-2 p-4">
                <Avatar src={room.creator?.avatarUrl} name={room.creator?.name ?? "Creator"} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="text-body font-semibold">{l.title}</p>
                  <p className="t-meta truncate">
                    {room.name}
                    {l.members_only ? " · members only" : ""}
                  </p>
                </div>
                <Link href={`/boardrooms/${room.slug}/live/${l.id}`} className={coralPill}>
                  Jump in
                </Link>
              </li>
            ))}
          </ul>
        </Band>
      )}

      <section aria-labelledby="worth-joining">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="worth-joining" className="t-headline">
            Boardrooms worth joining
          </h2>
          <form action="/boardrooms" className="relative w-full sm:w-72" role="search">
            {tag && <input type="hidden" name="tag" value={tag} />}
            <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-mute" />
            <input
              type="search"
              name="q"
              defaultValue={query ?? ""}
              placeholder="Search Boardrooms"
              aria-label="Search Boardrooms"
              className="h-10 w-full rounded-field border border-border bg-surface pl-9 pr-3 text-body focus-ring"
            />
          </form>
        </div>

        {tags.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5" aria-label="Tags">
            {tags.map((t) => (
              <Link
                key={t}
                href={hrefWith(tag === t ? undefined : t)}
                aria-current={tag === t ? "true" : undefined}
                className={buttonClass(tag === t ? "ink" : "subtle", "sm")}
              >
                {t}
              </Link>
            ))}
          </div>
        )}

        {found.length > 0 ? (
          <ul className="mt-6 columns-1 gap-4 sm:columns-2 lg:columns-3">
            {found.map((r) => (
              <li key={r.id} className="mb-4 break-inside-avoid">
                <WorthJoining room={r} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-6">
            <EmptyState
              icon={<UsersRound size={28} aria-hidden />}
              title={filtered ? "No Boardrooms match" : "No Boardrooms yet"}
              body={filtered ? "Try another tag or search." : "Boardrooms open as creators reach 100 followers on Stoa."}
            />
          </div>
        )}
      </section>
    </article>
  );
}

/** A Boardroom shown by its latest public post, so a reader sees what it is like inside. */
function WorthJoining({ room }: { room: RoomSummary }) {
  const p = room.latest;
  return (
    <Link href={`/boardrooms/${room.slug}`} className={cn(cardClass, "focus-ring block p-5 transition-colors hover:border-border-strong")}>
      <div className="flex items-center gap-3">
        <Avatar src={room.creator?.avatarUrl} name={room.creator?.name ?? "Creator"} size="md" />
        <div className="min-w-0 flex-1">
          <p className="t-title truncate">{room.name}</p>
          <p className="t-meta truncate">{membersLabel(room.memberCount)}</p>
        </div>
        {room.founding && <Chip className="border-border-strong text-text">Founding</Chip>}
      </div>
      {p ? (
        <div className="mt-4 rounded-inner bg-surface-2 p-4">
          <p className="t-meta flex items-center gap-1.5">
            {p.members_only && <Lock size={12} aria-hidden />}
            {postKindLabel(p)} · <span suppressHydrationWarning>{sinceLabel(p.created_at)}</span>
          </p>
          {p.title && <p className="mt-1.5 text-body font-semibold [text-wrap:balance]">{p.title}</p>}
          {p.body && <p className="mt-1 line-clamp-4 text-body text-text-mute">{p.body}</p>}
          {p.ticker && <span className="t-ticker mt-2 inline-block">{p.ticker}</span>}
        </div>
      ) : (
        <p className="t-meta mt-4">No posts yet.</p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        {room.joined && <Chip>Joined</Chip>}
        {room.tags.slice(0, 3).map((t) => (
          <Chip key={t}>{t}</Chip>
        ))}
      </div>
    </Link>
  );
}
