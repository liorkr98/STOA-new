import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { communitiesOnForSession } from "@/lib/communities/access";
import { hasUnlocked, nextUnlock, UNLOCKS } from "@/lib/communities/unlocks";
import { getCommunityBySlug, getMyMembership, listChannels, listOwnRules, type ChannelKind } from "@/lib/db/communities";
import { ChannelsForm, DetailsForm, RulesForm, type ChannelOffer } from "@/components/communities/admin/settings-forms";
import { buttonClass } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";

export const metadata: Metadata = { title: "Community settings" };

const OFFERS: { kind: ChannelKind; feature: keyof typeof UNLOCKS; label: string; hint: string }[] = [
  { kind: "general", feature: "general", label: "general", hint: "Where everyone talks." },
  { kind: "announcements", feature: "announcements", label: "announcements", hint: "Only you post here. Members read and react." },
  { kind: "lounge", feature: "lounge", label: "subscriber lounge", hint: "A room for your paying subscribers." },
  { kind: "insights", feature: "insights", label: "insights", hint: "Your longer notes, one place to find them." },
  { kind: "best_of", feature: "best_of", label: "best of", hint: "The best messages, saved so they don't scroll away." },
  { kind: "live_events", feature: "live_events", label: "live events", hint: "Scheduled sessions around earnings and big days." },
];

/** The creator's settings: details, rules, channels and their unlocks, bots. */
export default async function CommunitySettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await communitiesOnForSession())) notFound();
  const { slug } = await params;
  const community = await getCommunityBySlug(slug);
  if (!community) notFound();
  const membership = await getMyMembership(community.id);
  if (membership?.role !== "owner" || membership.removed_at) notFound();

  const [channels, rules] = await Promise.all([listChannels(community.id, { includeDisabled: true }), listOwnRules(community.id)]);
  const count = community.member_count;
  const open = (f: keyof typeof UNLOCKS) => hasUnlocked(f, count, community.founding);
  const offers: ChannelOffer[] = OFFERS.map((o) => ({
    kind: o.kind,
    label: o.label,
    hint: o.hint,
    needs: UNLOCKS[o.feature],
    unlocked: open(o.feature),
    existing: channels.find((c) => c.kind === o.kind) ?? null,
  }));
  const next = nextUnlock(count, community.founding);

  return (
    <article className="mx-auto w-full max-w-3xl py-10 sm:py-14">
      <Link href={`/communities/${community.slug}`} className="t-meta focus-ring rounded-button hover:text-text">
        {community.name}
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 className="t-headline">Settings</h1>
        <Link href={`/communities/${community.slug}/moderation`} className={buttonClass("ghost", "sm")}>
          <ShieldCheck size={15} aria-hidden />
          Moderation
        </Link>
      </div>
      <p className="t-meta mt-2">
        {count.toLocaleString("en-US")} members
        {community.founding ? " · Founding community: everything is open" : next ? ` · More opens at ${next.toLocaleString("en-US")}` : ""}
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

      <section className="mt-12" aria-labelledby="channels">
        <h2 id="channels" className="t-title">Channels</h2>
        <p className="t-meta mb-4 mt-1">Channels open as your community grows. Members count, not followers.</p>
        <ChannelsForm
          slug={community.slug}
          offers={offers}
          tickerRooms={channels.filter((c) => c.kind === "ticker")}
          tickerUnlocked={open("ticker")}
          customChannels={channels.filter((c) => c.kind === "custom")}
          customUnlocked={open("custom")}
          memberCount={count}
        />
      </section>

      <section className="mt-12" aria-labelledby="bots">
        <h2 id="bots" className="t-title">Bots</h2>
        <div className="mt-4 flex items-start gap-4 rounded-panel border border-border bg-surface p-4">
          <div className="min-w-0 flex-1">
            <p className="text-body font-semibold">Guard bot</p>
            <p className="t-meta">
              Holds messages that look like pumping, scams or personal advice until you or a moderator looks. On in every community.
            </p>
          </div>
          <Chip>Always on</Chip>
        </div>
        <p className="t-meta mt-3">
          {open("helper_bots") ? "Helper bots (welcome, FAQ, catch-up) are on their way." : `Helper bots open at ${UNLOCKS.helper_bots} members.`}
        </p>
      </section>
    </article>
  );
}
