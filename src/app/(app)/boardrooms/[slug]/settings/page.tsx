import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { communitiesOnForSession } from "@/lib/communities/access";
import { getCommunityBySlug, getMyMembership, listOwnRules } from "@/lib/db/communities";
import { DetailsForm, RulesForm } from "@/components/communities/admin/settings-forms";
import { buttonClass } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";

export const metadata: Metadata = { title: "Boardroom settings" };

/** The creator's settings: details, rules and the Guard bot. */
export default async function CommunitySettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await communitiesOnForSession())) notFound();
  const { slug } = await params;
  const community = await getCommunityBySlug(slug);
  if (!community) notFound();
  const membership = await getMyMembership(community.id);
  if (membership?.role !== "owner" || membership.removed_at) notFound();

  const rules = await listOwnRules(community.id);

  return (
    <article className="mx-auto w-full max-w-3xl py-10 sm:py-14">
      <Link href={`/boardrooms/${community.slug}`} className="t-meta focus-ring rounded-button hover:text-text">
        {community.name}
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 className="t-headline">Settings</h1>
        <Link href={`/boardrooms/${community.slug}/moderation`} className={buttonClass("ghost", "sm")}>
          <ShieldCheck size={15} aria-hidden />
          Moderation
        </Link>
      </div>
      <p className="t-meta mt-2">
        {community.member_count.toLocaleString("en-US")} members{community.founding ? " · Founding Boardroom" : ""}
      </p>

      <section className="mt-10" aria-labelledby="details">
        <h2 id="details" className="t-title mb-4">Details</h2>
        <DetailsForm
          slug={community.slug}
          initial={{ name: community.name, about: community.about, tags: community.tags, joinPolicy: community.join_policy }}
        />
      </section>

      <section className="mt-12" aria-labelledby="rules">
        <h2 id="rules" className="t-title">Your rules</h2>
        <p className="t-meta mb-4 mt-1">Shown under Stoa&apos;s four before anyone joins.</p>
        <RulesForm slug={community.slug} initial={rules.map((r) => ({ title: r.title, body: r.body }))} />
      </section>

      <section className="mt-12" aria-labelledby="bots">
        <h2 id="bots" className="t-title">Bots</h2>
        <div className="mt-4 flex items-start gap-4 rounded-panel border border-border bg-surface p-4">
          <div className="min-w-0 flex-1">
            <p className="text-body font-semibold">Guard bot</p>
            <p className="t-meta">
              Holds messages that look like pumping, scams or personal advice until you or a moderator looks. On in every Boardroom.
            </p>
          </div>
          <Chip>Always on</Chip>
        </div>
      </section>
    </article>
  );
}
