import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Search, UsersRound } from "lucide-react";
import { communitiesOnForSession } from "@/lib/communities/access";
import {
  listCommunities,
  listCommunitiesForYou,
  listMyCommunities,
  topTags,
  type Community,
  type CommunitySort,
} from "@/lib/db/communities";
import { getSessionProfile } from "@/lib/db/auth";
import { OPEN_MIN_FOLLOWERS } from "@/lib/communities/unlocks";
import { getProfilesByIds } from "@/lib/db/profiles";
import { followedAnalystIds } from "@/lib/db/social";
import { CommunityCard } from "@/components/communities/community-card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/design/cn";
import type { Profile } from "@/lib/types";

export const metadata: Metadata = {
  title: "Communities",
  description: "Talk markets with the creators you follow, and with each other.",
};

const SORTS: { key: "for-you" | CommunitySort; label: string }[] = [
  { key: "for-you", label: "For you" },
  { key: "popular", label: "Popular" },
  { key: "new", label: "New" },
  { key: "founding", label: "Founding" },
];

function dateline(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  });
}

function hrefWith(params: { sort?: string; tag?: string; q?: string }): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v) sp.set(k, v);
  const s = sp.toString();
  return s ? `/communities?${s}` : "/communities";
}

/**
 * Communities, in Explore's place: the reader's own communities first, then
 * "Find a community", sorted by the reader's choice and filtered by the
 * creators' own tags. No ranking of people: size is shown as a member count.
 */
export default async function CommunitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ sort?: string; tag?: string; q?: string }>;
}) {
  if (!(await communitiesOnForSession())) notFound();
  const [{ sort: rawSort, tag, q }, profile] = await Promise.all([searchParams, getSessionProfile()]);
  const userId = profile?.id ?? null;
  const sort = SORTS.some((s) => s.key === rawSort) ? (rawSort as (typeof SORTS)[number]["key"]) : "for-you";
  const filtered = Boolean(tag || q);

  const [mine, followed] = await Promise.all([
    listMyCommunities(),
    userId ? followedAnalystIds(userId) : Promise.resolve([] as string[]),
  ]);
  const found: Community[] =
    sort === "for-you" && !filtered
      ? await listCommunitiesForYou(followed)
      : await listCommunities({ sort: sort === "for-you" ? "popular" : sort, tag, query: q });

  const ownerIds = [...new Set([...mine, ...found].map((c) => c.owner_id))];
  const owners = new Map<string, Profile>((await getProfilesByIds(ownerIds)).map((p) => [p.id, p]));
  const mineIds = new Set(mine.map((c) => c.id));
  const tags = topTags(found);

  return (
    <article className="mx-auto w-full max-w-[var(--w-wide)] py-10 sm:py-14">
      <header className="border-b border-border pb-6">
        <h1 className="t-display">Communities</h1>
        <p className="t-meta mt-3">{dateline()}</p>
      </header>

      {profile && (profile.role === "analyst" || profile.role === "admin") && !mine.some((c) => c.role === "owner") && (
        <section className="mt-10 flex flex-col gap-4 rounded-panel border border-border bg-surface p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="t-title">Open your community</h2>
            <p className="t-meta mt-1">
              {(profile.role === "admin" || (profile.followers_count ?? 0) >= OPEN_MIN_FOLLOWERS)
                ? "A chat for you and your followers, with channels that open as it grows."
                : `Opens at ${OPEN_MIN_FOLLOWERS} followers on Stoa. You have ${(profile.followers_count ?? 0).toLocaleString("en-US")}.`}
            </p>
          </div>
          <Link href="/communities/new" className={buttonClass("ink", "md", "shrink-0")}>
            {(profile.role === "admin" || (profile.followers_count ?? 0) >= OPEN_MIN_FOLLOWERS) ? "Open your community" : "See what it takes"}
          </Link>
        </section>
      )}

      {mine.length > 0 && (
        <section className="mt-10" aria-labelledby="your-communities">
          <h2 id="your-communities" className="t-headline">Your communities</h2>
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {mine.map((c) => (
              <li key={c.id} className="flex">
                <CommunityCard community={c} owner={owners.get(c.owner_id) ?? null} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-12" aria-labelledby="find-a-community">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="find-a-community" className="t-headline">Find a community</h2>
          <form action="/communities" className="relative w-full sm:w-72" role="search">
            {sort !== "for-you" && <input type="hidden" name="sort" value={sort} />}
            <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-mute" />
            <input
              type="search"
              name="q"
              defaultValue={q ?? ""}
              placeholder="Search communities"
              aria-label="Search communities"
              className="h-10 w-full rounded-field border border-border bg-surface pl-9 pr-3 text-body focus-ring"
            />
          </form>
        </div>

        <nav aria-label="Sort" className="mt-5 flex flex-wrap gap-2">
          {SORTS.map((s) => (
            <Link
              key={s.key}
              href={hrefWith({ sort: s.key === "for-you" ? undefined : s.key, tag, q })}
              aria-current={s.key === sort ? "page" : undefined}
              className={buttonClass(s.key === sort ? "ink" : "subtle", "sm")}
            >
              {s.label}
            </Link>
          ))}
        </nav>

        {tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Tags">
            {tags.map((t) => (
              <Link
                key={t}
                href={hrefWith({ sort: sort === "for-you" ? undefined : sort, tag: tag === t ? undefined : t, q })}
                aria-current={tag === t ? "true" : undefined}
                className={cn(
                  "focus-ring inline-flex items-center rounded-chip border px-2.5 py-0.5 text-ticker font-semibold transition-colors",
                  tag === t ? "border-[var(--ink)] bg-[var(--ink)] text-paper" : "border-border bg-surface text-text-mute hover:border-border-strong",
                )}
              >
                {t}
              </Link>
            ))}
          </div>
        )}

        {found.length > 0 ? (
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {found.map((c) => (
              <li key={c.id} className="flex">
                <CommunityCard community={c} owner={owners.get(c.owner_id) ?? null} joined={mineIds.has(c.id)} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-6">
            <EmptyState
              icon={<UsersRound size={28} aria-hidden />}
              title={filtered ? "No communities match" : "No communities yet"}
              body={filtered ? "Try another tag or search." : "Communities open as creators reach 100 followers on Stoa."}
            />
          </div>
        )}
      </section>
    </article>
  );
}
