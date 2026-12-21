import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { communitiesOnForSession } from "@/lib/communities/access";
import { toChatAuthor } from "@/lib/communities/authors";
import { isMuted } from "@/lib/communities/chat";
import { getCommunityBySlug, getMyMembership, isSubscriberOf } from "@/lib/db/communities";
import { getBoardroomMessage, getQuestionsByIds, listLockedPosts, listReplies, messageCounts } from "@/lib/db/boardrooms";
import { listPollsByIds } from "@/lib/db/polls";
import { getSessionUserId } from "@/lib/db/auth";
import { getProfileById, getProfilesByIds } from "@/lib/db/profiles";
import { PostCard } from "@/components/boardrooms/post-card";
import { LockedCard } from "@/components/boardrooms/locked-card";
import { ReplyThread } from "@/components/boardrooms/reply-thread";

type Params = Promise<{ slug: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { id } = await params;
  if (!(await communitiesOnForSession())) return { title: "Boardrooms" };
  const post = await getBoardroomMessage(id);
  return { title: post?.title ?? "A Boardroom post" };
}

/** One post in full with every reply under it, and the box to add one. */
export default async function BoardroomPostPage({ params }: { params: Params }) {
  if (!(await communitiesOnForSession())) notFound();
  const { slug, id } = await params;
  const community = await getCommunityBySlug(slug);
  if (!community) notFound();

  const [post, owner, membership, userId] = await Promise.all([
    getBoardroomMessage(id),
    getProfileById(community.owner_id),
    getMyMembership(community.id),
    getSessionUserId(),
  ]);
  const creator = owner ? toChatAuthor(owner) : null;
  const subscribeHref = owner ? `/analyst/${owner.handle}` : "/boardrooms";
  const back = (
    <Link href={`/boardrooms/${community.slug}`} className="t-meta focus-ring rounded-button hover:text-text">
      {community.name}
    </Link>
  );

  if (!post || post.community_id !== community.id || post.kind !== "post" || post.removed_at) {
    const locked = (await listLockedPosts(community.id, 100)).find((p) => p.id === id);
    if (!locked) notFound();
    return (
      <article className="mx-auto w-full max-w-2xl py-8 sm:py-12">
        {back}
        <div className="mt-4">
          <LockedCard post={locked} creator={creator} subscribeHref={subscribeHref} />
        </div>
      </article>
    );
  }

  const member = membership && !membership.removed_at ? membership : null;
  const [replies, subscriber, questions, polls] = await Promise.all([
    listReplies(post.id),
    member && post.members_only && member.role === "member" ? isSubscriberOf(community.id) : Promise.resolve(true),
    post.question_id ? getQuestionsByIds([post.question_id]) : Promise.resolve([]),
    post.poll_id ? listPollsByIds([post.poll_id]) : Promise.resolve([]),
  ]);
  const staff = Boolean(member && member.role !== "member");
  const shown = replies.filter((r) => !r.held_at || staff || r.author_id === userId);
  const counts = await messageCounts([post.id, ...shown.map((r) => r.id)]);
  const question = questions[0] ?? null;
  const people = (
    await getProfilesByIds([...new Set([...shown.map((r) => r.author_id), question?.author_id].filter((x): x is string => Boolean(x)))])
  ).map(toChatAuthor);
  const mine = userId ? (people.find((p) => p.id === userId) ?? null) : null;
  const me = mine ?? (userId ? await getProfileById(userId).then((p) => (p ? toChatAuthor(p) : null)) : null);

  const canReply = Boolean(member) && !isMuted(member?.muted_until) && subscriber;
  const blockedReason = !userId
    ? "Sign in and join the Boardroom to reply."
    : membership?.removed_at
      ? "You were removed from this Boardroom."
      : !member
        ? "Join the Boardroom to reply."
        : !subscriber
          ? "Replies here are for members who subscribe."
          : "You are muted in this Boardroom for now.";

  return (
    <article className="mx-auto w-full max-w-2xl py-8 sm:py-12">
      {back}
      <div className="mt-4">
        <PostCard
          post={post}
          creator={creator}
          href={`/boardrooms/${community.slug}/p/${post.id}`}
          counts={counts.get(post.id)}
          question={question}
          questionAuthor={question ? (people.find((p) => p.id === question.author_id) ?? null) : null}
          poll={polls[0] ?? null}
          canLike={Boolean(member)}
          isAuthed={Boolean(userId)}
          full
        />
      </div>
      <ReplyThread
        slug={community.slug}
        postId={post.id}
        creatorId={community.owner_id}
        initialReplies={shown}
        initialAuthors={people}
        counts={Object.fromEntries(counts)}
        me={me}
        canReply={canReply}
        blockedReason={blockedReason}
      />
    </article>
  );
}
