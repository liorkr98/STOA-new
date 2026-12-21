import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { communitiesOnForSession } from "@/lib/communities/access";
import { OPEN_MIN_FOLLOWERS } from "@/lib/communities/unlocks";
import { toChatAuthor } from "@/lib/communities/authors";
import {
  getCommunitiesByIds,
  listCommunities,
  listCommunitiesForYou,
  listMyCommunities,
  topTags,
  type Community,
} from "@/lib/db/communities";
import { latestPublicPosts, listOpenLives, newPostCounts } from "@/lib/db/boardrooms";
import { getSessionProfile } from "@/lib/db/auth";
import { getProfilesByIds } from "@/lib/db/profiles";
import { followedAnalystIds } from "@/lib/db/social";
import { BoardroomsIndex, type LiveSummary, type RoomSummary } from "@/components/boardrooms/boardrooms-index";

export const metadata: Metadata = {
  title: "Boardrooms",
  description: "Follow a creator's thinking up close, reply under their posts and ask them what to cover next.",
};

function dateline(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "America/New_York",
  });
}

export default async function BoardroomsPage({ searchParams }: { searchParams: Promise<{ tag?: string; q?: string }> }) {
  if (!(await communitiesOnForSession())) notFound();
  const [{ tag, q }, profile] = await Promise.all([searchParams, getSessionProfile()]);
  const userId = profile?.id ?? null;

  const [mine, followed, openLives, fresh] = await Promise.all([
    listMyCommunities(),
    userId ? followedAnalystIds(userId) : Promise.resolve([] as string[]),
    listOpenLives(),
    userId ? newPostCounts() : Promise.resolve(new Map<string, number>()),
  ]);
  const found: Community[] =
    tag || q ? await listCommunities({ sort: "popular", tag, query: q }) : await listCommunitiesForYou(followed);

  const known = new Map<string, Community>([...mine, ...found].map((c) => [c.id, c]));
  const liveRoomIds = openLives.map((l) => l.community_id).filter((id) => !known.has(id));
  for (const c of await getCommunitiesByIds([...new Set(liveRoomIds)])) known.set(c.id, c);

  const all = [...known.values()];
  const [owners, latest] = await Promise.all([
    getProfilesByIds([...new Set(all.map((c) => c.owner_id))]),
    latestPublicPosts(all.map((c) => c.id)),
  ]);
  const ownersById = new Map(owners.map((p) => [p.id, toChatAuthor(p)]));
  const mineIds = new Set(mine.map((c) => c.id));

  const summary = (c: Community): RoomSummary => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    founding: c.founding,
    memberCount: c.member_count,
    tags: c.tags,
    creator: ownersById.get(c.owner_id) ?? null,
    latest: latest.get(c.id) ?? null,
    newPosts: fresh.get(c.id) ?? 0,
    joined: mineIds.has(c.id),
  });

  const live: LiveSummary[] = openLives
    .map((l) => {
      const c = known.get(l.community_id);
      return c ? { live: l, room: summary(c) } : null;
    })
    .filter((x): x is LiveSummary => x !== null);

  const isCreator = profile && (profile.role === "analyst" || profile.role === "admin");
  const ownsOne = mine.some((c) => c.role === "owner");
  const canOpen = profile?.role === "admin" || (profile?.followers_count ?? 0) >= OPEN_MIN_FOLLOWERS;

  return (
    <BoardroomsIndex
      dateline={dateline()}
      mine={mine.map(summary).sort((a, b) => b.newPosts - a.newPosts)}
      live={live}
      found={found.filter((c) => !mineIds.has(c.id) || Boolean(tag || q)).map(summary)}
      tags={topTags(found)}
      tag={tag}
      query={q}
      openYours={
        isCreator && !ownsOne
          ? {
              href: "/boardrooms/new",
              title: "Open your Boardroom",
              note: canOpen
                ? "Post to your members, answer their questions and run live nights. Your subscription opens the members-only parts."
                : `Opens at ${OPEN_MIN_FOLLOWERS} followers on Stoa. You have ${(profile?.followers_count ?? 0).toLocaleString("en-US")}.`,
              cta: canOpen ? "Open your Boardroom" : "See what it takes",
            }
          : null
      }
    />
  );
}
