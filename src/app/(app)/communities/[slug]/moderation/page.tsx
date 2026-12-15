import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Settings } from "lucide-react";
import { communitiesOnForSession } from "@/lib/communities/access";
import { toChatAuthor } from "@/lib/communities/authors";
import {
  getCommunityBySlug,
  getMessagesByIds,
  getMyMembership,
  listMembers,
  listReviewQueue,
  listStaff,
} from "@/lib/db/communities";
import { getProfilesByIds } from "@/lib/db/profiles";
import { MembersList, ReviewQueue, type QueueItem } from "@/components/communities/admin/moderation";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Moderation" };

/** For the creator and moderators: the review queue and the member list. */
export default async function ModerationPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await communitiesOnForSession())) notFound();
  const { slug } = await params;
  const community = await getCommunityBySlug(slug);
  if (!community) notFound();
  const me = await getMyMembership(community.id);
  if (!me || me.removed_at || me.role === "member") notFound();

  const [{ held, reports }, members, staffRows] = await Promise.all([
    listReviewQueue(community.id),
    listMembers(community.id, 500),
    listStaff(community.id),
  ]);
  const reportedIds = [...new Set(reports.map((r) => r.message_id))].filter((id) => !held.some((h) => h.id === id));
  const reported = (await getMessagesByIds(reportedIds)).filter((m) => !m.removed_at);

  const reportsByMessage = new Map<string, string[]>();
  for (const r of reports) {
    const list = reportsByMessage.get(r.message_id) ?? [];
    list.push(r.sent_to === "stoa" ? "Reported to Stoa" : "Reported by a member");
    reportsByMessage.set(r.message_id, list);
  }
  const items: QueueItem[] = [...held, ...reported]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((m) => ({ message: m, why: [...new Set(reportsByMessage.get(m.id) ?? [])] }));

  const ids = [...new Set([...items.map((i) => i.message.author_id), ...members.map((m) => m.user_id)].filter((x): x is string => Boolean(x)))];
  const authors = Object.fromEntries((await getProfilesByIds(ids)).map((p) => [p.id, toChatAuthor(p)]));
  const staff = Object.fromEntries(staffRows.map((s) => [s.user_id, s.role]));

  return (
    <article className="mx-auto w-full max-w-3xl py-10 sm:py-14">
      <Link href={`/communities/${community.slug}`} className="t-meta focus-ring rounded-button hover:text-text">
        {community.name}
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 className="t-headline">Moderation</h1>
        {me.role === "owner" && (
          <Link href={`/communities/${community.slug}/settings`} className={buttonClass("ghost", "sm")}>
            <Settings size={15} aria-hidden />
            Settings
          </Link>
        )}
      </div>

      <section className="mt-10" aria-labelledby="review">
        <h2 id="review" className="t-title">Review</h2>
        <p className="t-meta mb-4 mt-1">Held by the Guard bot or reported by members. Keep puts a held message into the chat.</p>
        <ReviewQueue slug={community.slug} items={items} authors={authors} staff={staff} />
      </section>

      <section className="mt-12" aria-labelledby="members">
        <h2 id="members" className="t-title">Members</h2>
        <p className="t-meta mb-4 mt-1">{community.member_count.toLocaleString("en-US")} members</p>
        <MembersList slug={community.slug} communityId={community.id} members={members} authors={authors} myRole={me.role} meId={me.user_id} />
      </section>
    </article>
  );
}
