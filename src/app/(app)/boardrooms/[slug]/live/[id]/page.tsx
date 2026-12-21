import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { communitiesOnForSession } from "@/lib/communities/access";
import { toChatAuthor } from "@/lib/communities/authors";
import { isMuted } from "@/lib/communities/chat";
import { getCommunityBySlug, getMyMembership, isSubscriberOf } from "@/lib/db/communities";
import { getLive, listLiveMessages } from "@/lib/db/boardrooms";
import { getSessionUserId } from "@/lib/db/auth";
import { getProfileById, getProfilesByIds } from "@/lib/db/profiles";
import { buttonClass } from "@/components/ui/button";
import { LiveRoom } from "@/components/boardrooms/live-room";

type Params = Promise<{ slug: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  if (!(await communitiesOnForSession())) return { title: "Boardrooms" };
  const live = await getLive(id);
  return { title: live?.title ?? "Live night" };
}

/** A live night in a Boardroom, open while it is on and read-only after. */
export default async function LiveNightPage({ params }: { params: Params }) {
  if (!(await communitiesOnForSession())) notFound();
  const { slug, id } = await params;
  const community = await getCommunityBySlug(slug);
  if (!community) notFound();
  const live = await getLive(id);
  if (!live || live.community_id !== community.id) notFound();

  const [owner, membership, userId] = await Promise.all([
    getProfileById(community.owner_id),
    getMyMembership(community.id),
    getSessionUserId(),
  ]);
  const member = membership && !membership.removed_at ? membership : null;
  const isOwner = member?.role === "owner";
  const isStaff = Boolean(member && member.role !== "member");
  const subscriber = isStaff || (member && live.members_only ? await isSubscriberOf(community.id) : !live.members_only);
  const firstName = (owner?.display_name ?? "the creator").split(" ")[0];

  const header = (
    <header className="border-b border-border pb-5">
      <Link href={`/boardrooms/${community.slug}`} className="t-meta focus-ring rounded-button hover:text-text">
        {community.name}
      </Link>
      <h1 className="t-headline mt-3 [text-wrap:balance]">{live.title}</h1>
      {!live.started_at && live.scheduled_for && (
        <p className="t-meta mt-2" suppressHydrationWarning>
          Starts {new Date(live.scheduled_for).toLocaleString("en-US", { weekday: "long", hour: "numeric", minute: "2-digit" })}
        </p>
      )}
    </header>
  );

  if (live.members_only && !subscriber) {
    return (
      <article className="mx-auto w-full max-w-2xl py-8 sm:py-12">
        {header}
        <div className="band-block mt-6 rounded-panel border border-border bg-surface p-6">
          <h2 className="t-title">A live night for members</h2>
          <p className="t-meta mt-1">Subscribe to {firstName} to join this one, read it after, and open every members-only post.</p>
          {owner && (
            <Link href={`/analyst/${owner.handle}`} className={`${buttonClass("coral", "sm")} mt-4`}>
              Subscribe
            </Link>
          )}
        </div>
      </article>
    );
  }

  if (!live.started_at) {
    return (
      <article className="mx-auto w-full max-w-2xl py-8 sm:py-12">
        {header}
        <p className="t-meta mt-6">It hasn&apos;t started yet. The chat opens here when {firstName} starts it.</p>
      </article>
    );
  }

  const messages = await listLiveMessages(live.id);
  const authors = (await getProfilesByIds([...new Set(messages.map((m) => m.author_id).filter((x): x is string => Boolean(x)))])).map(
    toChatAuthor,
  );
  const muted = isMuted(member?.muted_until);

  return (
    <article className="mx-auto flex w-full max-w-2xl flex-col py-8 sm:py-12">
      {header}
      <LiveRoom
        slug={community.slug}
        initialLive={live}
        creatorId={community.owner_id}
        initialMessages={messages}
        initialAuthors={authors}
        meId={userId}
        isOwner={isOwner}
        isStaff={isStaff}
        canWrite={Boolean(member) && !muted}
        blockedReason={!userId ? "Sign in and join the Boardroom to talk." : !member ? "Join the Boardroom to talk." : "You are muted in this Boardroom for now."}
      />
    </article>
  );
}
