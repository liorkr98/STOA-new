import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { communitiesOnForSession } from "@/lib/communities/access";
import { STOA_RULES } from "@/lib/communities/rules";
import { toChatAuthor } from "@/lib/communities/authors";
import { getCommunityBySlug, getMyMembership, isSubscriberOf, listOwnRules } from "@/lib/db/communities";
import {
  getQuestionsByIds,
  latestReplies,
  listLives,
  listLockedPosts,
  listOpenQuestions,
  listPosts,
  liveTurnout,
  markSeen,
  messageCounts,
  type BoardroomMessage,
  type LockedPost,
} from "@/lib/db/boardrooms";
import { listPollsByIds } from "@/lib/db/polls";
import { getSessionUserId } from "@/lib/db/auth";
import { getProfileById, getProfilesByIds } from "@/lib/db/profiles";
import { buttonClass } from "@/components/ui/button";
import { JoinButton } from "@/components/communities/join-button";
import { BoardroomView, SHOWS, type BoardroomShow, type ScrollItem, type Viewer } from "@/components/boardrooms/boardroom-view";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!(await communitiesOnForSession())) return { title: "Boardrooms" };
  const community = await getCommunityBySlug(slug);
  return { title: community?.name ?? "Boardrooms", description: community?.about || undefined };
}

/**
 * A creator's Boardroom: their posts, newest first, with members' replies
 * under each. Members-only posts show as a locked title to anyone who does
 * not subscribe. Ended live nights stay in the scroll as a recap.
 */
export default async function BoardroomPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ show?: string }>;
}) {
  if (!(await communitiesOnForSession())) notFound();
  const [{ slug }, { show: rawShow }] = await Promise.all([params, searchParams]);
  const community = await getCommunityBySlug(slug);
  if (!community) notFound();
  const show: BoardroomShow = SHOWS.some((s) => s.key === rawShow) ? (rawShow as BoardroomShow) : "all";

  const [owner, ownRules, membership, userId, lives] = await Promise.all([
    getProfileById(community.owner_id),
    listOwnRules(community.id),
    getMyMembership(community.id),
    getSessionUserId(),
    listLives(community.id),
  ]);

  const viewer: Viewer = !userId
    ? "signed_out"
    : membership?.removed_at
      ? "removed"
      : membership?.role === "owner"
        ? "owner"
        : membership
          ? "member"
          : "visitor";
  const staff = viewer === "owner" || (viewer === "member" && membership?.role !== "member");
  const subscriber = viewer === "owner" ? true : userId ? await isSubscriberOf(community.id) : false;

  const wantsPosts = show !== "lives";
  const wantsLocked = !subscriber && !staff && (show === "all" || show === "members");
  const wantsRecaps = show === "all" || show === "lives";

  const [posts, locked, questions] = await Promise.all([
    wantsPosts ? listPosts(community.id, { filter: show === "answers" ? "answers" : show === "members" ? "members" : "all" }) : Promise.resolve([] as BoardroomMessage[]),
    wantsLocked ? listLockedPosts(community.id) : Promise.resolve([] as LockedPost[]),
    listOpenQuestions(community.id),
  ]);
  const visible = posts.filter((p) => !p.hidden_at || staff);
  const ids = visible.map((p) => p.id);
  const answeredIds = [...new Set(visible.map((p) => p.question_id).filter((id): id is string => Boolean(id)))];
  const pollIds = [...new Set(visible.map((p) => p.poll_id).filter((id): id is string => Boolean(id)))];
  const ended = wantsRecaps ? lives.ended : [];

  const [counts, previews, answered, polls, turnouts] = await Promise.all([
    messageCounts(ids),
    latestReplies(ids),
    getQuestionsByIds(answeredIds),
    listPollsByIds(pollIds),
    Promise.all(ended.map((l) => liveTurnout(l.id))),
  ]);
  const questionsById = new Map(answered.map((q) => [q.id, q]));
  const pollsById = new Map(polls.map((p) => [p.id, p]));

  const peopleIds = new Set<string>();
  for (const list of previews.values()) for (const r of list) if (r.author_id) peopleIds.add(r.author_id);
  for (const q of [...answered, ...questions]) peopleIds.add(q.author_id);
  const people = (await getProfilesByIds([...peopleIds])).map(toChatAuthor);
  const peopleById = new Map(people.map((p) => [p.id, p]));

  const items: ScrollItem[] = [
    ...visible.map((post): ScrollItem => {
      const question = post.question_id ? (questionsById.get(post.question_id) ?? null) : null;
      return {
        type: "post",
        at: post.created_at,
        post,
        counts: counts.get(post.id),
        preview: previews.get(post.id) ?? [],
        question,
        questionAuthor: question ? (peopleById.get(question.author_id) ?? null) : null,
        poll: post.poll_id ? (pollsById.get(post.poll_id) ?? null) : null,
      };
    }),
    ...locked.map((post): ScrollItem => ({ type: "locked", at: post.created_at, post })),
    ...ended.map((live, i): ScrollItem => ({ type: "recap", at: live.ended_at ?? live.created_at, live, turnout: turnouts[i] ?? 0 })),
  ].sort((a, b) => b.at.localeCompare(a.at));

  if (viewer === "member" || viewer === "owner") await markSeen(community.id);

  const creator = owner ? toChatAuthor(owner) : null;
  const subscribeHref = owner ? `/analyst/${owner.handle}` : "/boardrooms";
  const rules = ownRules.map((r) => ({ title: r.title, body: r.body }));
  const needsSubscription = community.join_policy === "subscribers" && !subscriber;

  const joinControl =
    viewer === "signed_out" ? (
      <Link href={`/sign-in?next=${encodeURIComponent(`/boardrooms/${community.slug}`)}`} className={buttonClass("ink", "md")}>
        Sign in to join
      </Link>
    ) : viewer === "removed" ? (
      <p className="t-meta">You were removed from this Boardroom.</p>
    ) : viewer === "member" ? (
      <span className={buttonClass("subtle", "md")}>Joined</span>
    ) : needsSubscription ? (
      <p className="t-meta">Open to {creator?.name ?? "the creator"}&apos;s subscribers.</p>
    ) : (
      <JoinButton slug={community.slug} communityName={community.name} stoaRules={STOA_RULES} ownRules={rules} variant="ink" />
    );

  return (
    <BoardroomView
      slug={community.slug}
      name={community.name}
      about={community.about}
      founding={community.founding}
      memberCount={community.member_count}
      creator={creator}
      viewer={viewer}
      subscriber={viewer !== "owner" && subscriber}
      subscribeHref={subscribeHref}
      joinControl={joinControl}
      show={show}
      items={items}
      authors={people}
      lives={{ open: lives.open, upcoming: lives.upcoming }}
      askQuestions={questions.map((q) => ({ id: q.id, body: q.body, asked: q.asked, mine: q.mine }))}
      openQuestions={
        viewer === "owner"
          ? questions.map((q) => ({ id: q.id, body: q.body, asked: q.asked, askedBy: peopleById.get(q.author_id)?.name ?? "A member" }))
          : []
      }
      stoaRules={STOA_RULES}
      ownRules={rules}
    />
  );
}
