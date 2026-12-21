import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { format } from "date-fns";
import { getSessionProfile } from "@/lib/db/auth";
import { countReferrals } from "@/lib/db/profiles";
import { listAnalystSubscribers } from "@/lib/db/subscriptions";
import { subscriberCount } from "@/lib/db/social";
import { compact } from "@/lib/format";
import { CopyButton } from "@/components/ui/copy-button";
import { SubscriberTable, type SubscriberRowVM } from "@/components/studio/subscriber-table";
import { Band } from "@/components/ui/band";
import { PageHead } from "@/components/ui/page-head";

export const metadata: Metadata = { title: "Audience" };

function initialsOf(name: string) {
  return name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
}

export default async function StudioAudiencePage() {
  const profile = await getSessionProfile();
  if (!profile) redirect("/sign-in");
  const [subs, count, referralCount] = await Promise.all([
    listAnalystSubscribers(profile.id),
    subscriberCount(profile.id),
    countReferrals(profile.id),
  ]);
  const host = (await headers()).get("host");
  const protocol = process.env.NODE_ENV === "production" ? "https" : "http";
  const referralLink = host ? `${protocol}://${host}/sign-up?ref=${profile.handle}` : `/sign-up?ref=${profile.handle}`;

  const rows: SubscriberRowVM[] = subs.map((s) => {
    const name = s.subscriber?.display_name ?? "Subscriber";
    const cancelling = s.status === "cancelled";
    return {
      id: s.subscriber_id,
      name,
      initials: initialsOf(name),
      joined: format(new Date(s.started_at), "MMM d, yyyy"),
      statusLabel: cancelling ? `Cancelling · until ${format(new Date(s.renews_at), "MMM d")}` : "Active",
      statusTone: cancelling ? "muted" : "active",
    };
  });

  const metrics = [
    { label: "Subscribers", value: compact(count) },
    { label: "Followers", value: compact(profile.followers_count) },
    { label: "Referral signups", value: compact(referralCount) },
    { label: "Monthly sub price", value: profile.sub_price ? `$${profile.sub_price}` : "Not set" },
  ];

  return (
    <div className="mx-auto w-full max-w-[var(--w-wide)] flex flex-col gap-10">
      <PageHead title="Audience" sub="Who&apos;s reading, and who&apos;s paying." />

      {/* Metric strip */}
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-3.5">
        {metrics.map((m) => (
          <div key={m.label} className="rounded-inner bg-surface-2 px-5 py-4">
            <div className="num text-ticker text-text-mute">{m.label}</div>
            <div className="mt-2.5 text-headline font-semibold tracking-tight">{m.value}</div>
          </div>
        ))}
      </div>

      <Band title="Referral link" accent="Referral" block className="band-flush">
        <div className="mt-2 flex flex-col gap-3 rounded-inner bg-surface-2 p-5 sm:flex-row sm:items-center">
          <code className="num min-w-0 flex-1 overflow-x-auto rounded-inner border border-border bg-bg px-3 py-2 text-body">
            {referralLink}
          </code>
          <CopyButton value={referralLink} label="Copy" />
        </div>
        <p className="num mt-3 text-ticker text-text-mute">
          Signups attributed to you are counted above.
        </p>
      </Band>

      {/* Subscribers */}
      <Band title="Subscribers" accent="Subscribers" block className="band-flush">
        {rows.length === 0 ? (
          <p className="t-meta">No subscribers yet.</p>
        ) : (
          <SubscriberTable rows={rows} />
        )}
      </Band>
    </div>
  );
}
