import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { communitiesOnForSession } from "@/lib/communities/access";
import { canOpenCommunity, OPEN_MIN_FOLLOWERS, UNLOCKS } from "@/lib/communities/unlocks";
import { getCommunityByOwner } from "@/lib/db/communities";
import { getSessionProfile } from "@/lib/db/auth";
import { OpenCommunityForm } from "@/components/communities/admin/open-form";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Open your community" };

/** Opening a community: 100 Stoa followers. Under that, what is left to go. */
export default async function NewCommunityPage() {
  if (!(await communitiesOnForSession())) notFound();
  const profile = await getSessionProfile();
  if (!profile) redirect(`/sign-in?next=${encodeURIComponent("/communities/new")}`);
  const existing = await getCommunityByOwner(profile.id);
  if (existing) redirect(`/communities/${existing.slug}/settings`);
  const followers = profile.followers_count ?? 0;
  const admin = profile.role === "admin";

  return (
    <article className="mx-auto w-full max-w-2xl py-10 sm:py-14">
      <Link href="/communities" className="t-meta focus-ring rounded-button hover:text-text">
        Communities
      </Link>
      <h1 className="t-headline mt-3">Open your community</h1>
      {canOpenCommunity(followers, admin) ? (
        <>
          {admin ? (
            <p className="t-body mt-3">
              As a Stoa admin you can open one without the {OPEN_MIN_FOLLOWERS} followers. It opens as a founding community, with
              every channel and tool unlocked from day one.
            </p>
          ) : (
          <p className="t-body mt-3">
            It starts with a general chat and the Guard bot. More opens as members join: announcements, the subscriber lounge and
            helper bots at {UNLOCKS.announcements}, ticker rooms, Best of, insights and polls at {UNLOCKS.ticker}, live events at{" "}
            {UNLOCKS.live_events.toLocaleString("en-US")}.
          </p>
          )}
          <div className="mt-8">
            <OpenCommunityForm suggestedName={`${profile.display_name}'s community`} />
          </div>
        </>
      ) : (
        <div className="mt-6 rounded-panel border border-border bg-surface p-6">
          <p className="t-title">{(OPEN_MIN_FOLLOWERS - followers).toLocaleString("en-US")} followers to go</p>
          <div className="mt-4 h-2 overflow-hidden rounded-button bg-surface-2" aria-hidden>
            <div className="h-full bg-[var(--ink)]" style={{ width: `${Math.min(100, (followers / OPEN_MIN_FOLLOWERS) * 100)}%` }} />
          </div>
          <p className="t-meta mt-2">
            {followers.toLocaleString("en-US")} of {OPEN_MIN_FOLLOWERS} followers on Stoa
          </p>
          <p className="t-body mt-4">
            A community opens once {OPEN_MIN_FOLLOWERS} people follow you on Stoa. Publishing is the way there.
          </p>
          <Link href="/studio/compose" className={buttonClass("ink", "md", "mt-5")}>
            Publish something
          </Link>
        </div>
      )}
    </article>
  );
}
