import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { communitiesOnForSession } from "@/lib/communities/access";
import { canOpenCommunity, OPEN_MIN_FOLLOWERS } from "@/lib/communities/unlocks";
import { getCommunityByOwner } from "@/lib/db/communities";
import { getSessionProfile } from "@/lib/db/auth";
import { OpenCommunityForm } from "@/components/communities/admin/open-form";
import { buttonClass } from "@/components/ui/button";

export const metadata: Metadata = { title: "Open your Boardroom" };

/** Opening a Boardroom: 100 Stoa followers. Under that, what is left to go. */
export default async function NewBoardroomPage() {
  if (!(await communitiesOnForSession())) notFound();
  const profile = await getSessionProfile();
  if (!profile) redirect(`/sign-in?next=${encodeURIComponent("/boardrooms/new")}`);
  const existing = await getCommunityByOwner(profile.id);
  if (existing) redirect(`/boardrooms/${existing.slug}/settings`);
  const followers = profile.followers_count ?? 0;
  const admin = profile.role === "admin";

  return (
    <article className="mx-auto w-full max-w-2xl py-10 sm:py-14">
      <Link href="/boardrooms" className="t-meta focus-ring rounded-button hover:text-text">
        Boardrooms
      </Link>
      <h1 className="t-headline mt-3">Open your Boardroom</h1>
      {canOpenCommunity(followers, admin) ? (
        <>
          <p className="t-body mt-3">
            Your Boardroom is where your members follow your thinking up close. Only you post; members reply under your posts, ask
            you questions and talk with you on live nights. Anyone can join for free. Your subscribers also get the posts and live
            nights you mark members only.
          </p>
          {admin && (
            <p className="t-meta mt-3">As a Stoa admin you can open one without the {OPEN_MIN_FOLLOWERS} followers. It opens as a founding Boardroom.</p>
          )}
          <div className="mt-8">
            <OpenCommunityForm suggestedName={`${profile.display_name}'s Boardroom`} />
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
            A Boardroom opens once {OPEN_MIN_FOLLOWERS} people follow you on Stoa. Publishing is the way there.
          </p>
          <Link href="/studio/compose" className={buttonClass("ink", "md", "mt-5")}>
            Publish something
          </Link>
        </div>
      )}
    </article>
  );
}
