import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Hash, Lock, Pin, UsersRound } from "lucide-react";
import { communitiesOnForSession } from "@/lib/communities/access";
import { STOA_RULES } from "@/lib/communities/rules";
import {
  getCommunityBySlug,
  getMyMembership,
  isSubscriberOf,
  listBestOf,
  listChannels,
  listMembers,
  listMessages,
  listOwnRules,
  listPinned,
  listPinnedIds,
  listStaff,
  type Community,
  type CommunityChannel,
  type CommunityMember,
  type CommunityMessage,
} from "@/lib/db/communities";
import { toChatAuthor } from "@/lib/communities/authors";
import { Room } from "@/components/communities/room/room";
import { listPollsByIds } from "@/lib/db/polls";
import { hasUnlocked } from "@/lib/communities/unlocks";
import { getSessionUserId } from "@/lib/db/auth";
import { getProfileById, getProfilesByIds } from "@/lib/db/profiles";
import { Avatar } from "@/components/ui/avatar";
import { AvatarStack } from "@/components/ui/avatar-stack";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { buttonClass } from "@/components/ui/button";
import { JoinButton, RuleList } from "@/components/communities/join-button";
import { memberCountLabel } from "@/components/communities/community-card";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!(await communitiesOnForSession())) return { title: "Communities" };
  const community = await getCommunityBySlug(slug);
  return { title: community?.name ?? "Communities", description: community?.about || undefined };
}

/**
 * A community from the outside: who runs it, what it is about, its rules, its
 * channels and its pinned messages. The chat itself is for members only.
 */
export default async function CommunityPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ c?: string }>;
}) {
  if (!(await communitiesOnForSession())) notFound();
  const [{ slug }, { c: channelParam }] = await Promise.all([params, searchParams]);
  const community = await getCommunityBySlug(slug);
  if (!community) notFound();

  const [owner, ownRules, channels, pinned, membership, userId] = await Promise.all([
    getProfileById(community.owner_id),
    listOwnRules(community.id),
    listChannels(community.id),
    listPinned(community.id, 5),
    getMyMembership(community.id),
    getSessionUserId(),
  ]);
  const authors = new Map(
    (await getProfilesByIds([...new Set(pinned.map((m) => m.author_id).filter((id): id is string => Boolean(id)))])).map(
      (p) => [p.id, p],
    ),
  );
  const member = membership && !membership.removed_at ? membership : null;
  if (member) {
    return (
      <MemberRoom
        community={community}
        channels={channels}
        channelParam={channelParam}
        member={member}
        pinned={pinned}
        ownRules={ownRules.map((r) => ({ title: r.title, body: r.body }))}
      />
    );
  }
  const removed = Boolean(membership?.removed_at);
  const subscribersOnly = community.join_policy === "subscribers";
  const canSubscribeFirst = subscribersOnly && userId ? !(await isSubscriberOf(community.id)) : false;
  const ownerName = owner?.display_name ?? "Creator";
  const rules = ownRules.map((r) => ({ title: r.title, body: r.body }));
  const faces = (await getProfilesByIds((await listMembers(community.id, 5)).map((m) => m.user_id))).map((p) => ({
    id: p.id,
    name: p.display_name,
    avatarUrl: p.avatar_url,
  }));

  return (
    <article className="mx-auto w-full max-w-[var(--w-wide)] py-10 sm:py-14">
      <Link href="/communities" className="t-meta focus-ring rounded-button hover:text-text">
        Communities
      </Link>

      <header className="mt-4 flex flex-col gap-6 border-b border-border pb-8 md:flex-row md:items-end md:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar src={owner?.avatar_url} name={ownerName} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="t-headline">{community.name}</h1>
              {community.founding && <Chip className="border-border-strong text-text">Founding</Chip>}
            </div>
            <p className="t-meta mt-1">
              {owner ? (
                <Link href={`/analyst/${owner.handle}`} className="focus-ring rounded-button hover:text-text">
                  by {ownerName}
                </Link>
              ) : (
                <>by {ownerName}</>
              )}
              {faces.length === 0 ? (
                <>
                  <span aria-hidden> · </span>
                  <span className="inline-flex items-center gap-1">
                    <UsersRound size={13} aria-hidden />
                    {memberCountLabel(community.member_count)}
                  </span>
                </>
              ) : null}
            </p>
            {faces.length > 0 ? (
              <div className="mt-2">
                <AvatarStack people={faces} size="xs" label={memberCountLabel(community.member_count)} />
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {removed ? (
            <p className="t-meta">You were removed from this community.</p>
          ) : !userId ? (
            <Link
              href={`/sign-in?next=${encodeURIComponent(`/communities/${community.slug}`)}`}
              className={buttonClass("coral")}
            >
              Sign in to join
            </Link>
          ) : canSubscribeFirst && owner ? (
            <Link href={`/analyst/${owner.handle}`} className={buttonClass("coral")}>
              Subscribe to join
            </Link>
          ) : (
            <JoinButton slug={community.slug} communityName={community.name} stoaRules={STOA_RULES} ownRules={rules} />
          )}
        </div>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-8">
          {(community.about || community.tags.length > 0) && (
            <section aria-labelledby="about">
              <h2 id="about" className="t-title">About</h2>
              {community.about && <p className="t-body mt-2 text-text">{community.about}</p>}
              {community.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {community.tags.map((t) => (
                    <Link key={t} href={`/communities?tag=${encodeURIComponent(t)}`} className="focus-ring rounded-chip">
                      <Chip className="hover:border-border-strong">{t}</Chip>
                    </Link>
                  ))}
                </div>
              )}
              {subscribersOnly && <p className="t-meta mt-3">Open to the creator&apos;s subscribers.</p>}
            </section>
          )}

          <section aria-labelledby="pinned">
            <h2 id="pinned" className="t-title flex items-center gap-2">
              <Pin size={16} aria-hidden />
              Pinned
            </h2>
            {pinned.length === 0 ? (
              <p className="t-meta mt-2">Nothing pinned yet.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {pinned.map((m) => {
                  const a = m.author_id ? authors.get(m.author_id) : null;
                  const name = a?.display_name ?? (m.bot ? "Stoa bot" : "Member");
                  return (
                    <li key={m.id}>
                      <Card className="flex gap-3 p-4">
                        <Avatar src={a?.avatar_url} name={name} size="sm" />
                        <div className="min-w-0">
                          <p className="t-meta">
                            <span className="font-semibold text-text">{name}</span>
                            <span aria-hidden> · </span>
                            {new Date(m.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                          </p>
                          <p className="mt-1 whitespace-pre-line break-words text-body">{m.body}</p>
                        </div>
                      </Card>
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="t-meta mt-3">Join to read the whole chat.</p>
          </section>
        </div>

        <aside className="flex flex-col gap-8">
          <section aria-labelledby="channels">
            <h2 id="channels" className="t-title">Channels</h2>
            <ul className="mt-3 flex flex-col gap-1">
              {channels.map((c) => (
                <li key={c.id} className="flex items-center gap-2 rounded-inner px-2 py-1.5 text-body">
                  <Hash size={15} aria-hidden className="text-text-mute" />
                  <span className="min-w-0 flex-1 truncate">{c.ticker ? <span className="t-ticker">{c.ticker}</span> : c.name}</span>
                  {c.kind === "lounge" && (
                    <span className="t-meta inline-flex items-center gap-1">
                      <Lock size={12} aria-hidden />
                      Subscribers
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="rules">
            <h2 id="rules" className="t-title mb-3">Rules</h2>
            <RuleList heading="Stoa's rules" rules={STOA_RULES} />
            {rules.length > 0 && <RuleList heading="The creator's rules" rules={rules} />}
          </section>
        </aside>
      </div>
    </article>
  );
}

/** A member's view: the chat itself. */
async function MemberRoom({
  community,
  channels,
  channelParam,
  member,
  pinned,
  ownRules,
}: {
  community: Community;
  channels: CommunityChannel[];
  channelParam: string | undefined;
  member: CommunityMember;
  pinned: CommunityMessage[];
  ownRules: { title: string; body: string }[];
}) {
  const staffRows = await listStaff(community.id);
  const staff = Object.fromEntries(staffRows.map((s) => [s.user_id, s.role]));
  const seesLounge = member.role !== "member" || (await isSubscriberOf(community.id));
  const open = channels.filter((c) => c.kind !== "lounge" || seesLounge);
  const channel = open.find((c) => c.id === channelParam) ?? open.find((c) => c.kind === "general") ?? open[0];
  if (!channel) notFound();

  const isBestOf = channel.kind === "best_of";
  const [messages, bestOf] = await Promise.all([
    isBestOf ? Promise.resolve([] as CommunityMessage[]) : listMessages(channel.id, { limit: 50 }),
    isBestOf ? listBestOf(community.id) : Promise.resolve(null),
  ]);
  const authorIds = [
    ...new Set([...messages, ...(bestOf ?? []), ...pinned].map((m) => m.author_id).filter((id): id is string => Boolean(id))),
  ];
  const pollIds = [...new Set([...messages, ...(bestOf ?? [])].map((m) => m.poll_id).filter((id): id is string => Boolean(id)))];
  const [authorRows, polls, pinnedIds] = await Promise.all([
    getProfilesByIds(authorIds),
    listPollsByIds(pollIds),
    listPinnedIds(community.id),
  ]);
  const authors = authorRows.map(toChatAuthor);
  const staffMember = member.role !== "member";

  return (
    <div className="mx-auto h-full w-full max-w-[var(--w-wide)]">
      <Room
        key={channel.id}
        community={{
          id: community.id,
          slug: community.slug,
          name: community.name,
          about: community.about,
          tags: community.tags,
          founding: community.founding,
          memberCount: community.member_count,
        }}
        channels={open}
        channel={channel}
        me={{ id: member.user_id, role: member.role, mutedUntil: member.muted_until }}
        initialMessages={messages}
        initialAuthors={authors}
        staff={staff}
        pinned={pinned}
        bestOf={bestOf}
        stoaRules={STOA_RULES}
        ownRules={ownRules}
        pinnedIds={pinnedIds}
        polls={polls}
        bestOfOpen={hasUnlocked("best_of", community.member_count, community.founding)}
        canPoll={staffMember && hasUnlocked("polls", community.member_count, community.founding)}
      />
    </div>
  );
}
