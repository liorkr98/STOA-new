import { DevAppShell } from "@/app/dev/_app-shell";
import { ChannelsForm, DetailsForm, RulesForm, type ChannelOffer } from "@/components/communities/admin/settings-forms";
import { MembersList, ReviewQueue } from "@/components/communities/admin/moderation";
import { UNLOCKS } from "@/lib/communities/unlocks";
import type { CommunityChannel, CommunityMember, CommunityMessage } from "@/lib/db/communities";

const C = "00000000-0000-4000-8000-0000000000c1";
const COUNT = 340;
const ch = (id: string, kind: CommunityChannel["kind"], name: string): CommunityChannel => ({ id, community_id: C, kind, name, ticker: null, enabled: true, position: 0 });
const EXISTING = [ch("g", "general", "general"), ch("a", "announcements", "announcements")];
const OFFERS: ChannelOffer[] = (
  [
    ["general", "general", "Where everyone talks."],
    ["announcements", "announcements", "Only you post here. Members read and react."],
    ["lounge", "subscriber lounge", "A room for your paying subscribers."],
    ["insights", "insights", "Your longer notes, one place to find them."],
    ["best_of", "best of", "The best messages, saved so they don't scroll away."],
    ["live_events", "live events", "Scheduled sessions around earnings and big days."],
  ] as const
).map(([kind, label, hint]) => ({
  kind,
  label,
  hint,
  needs: UNLOCKS[kind],
  unlocked: COUNT >= UNLOCKS[kind],
  existing: EXISTING.find((c) => c.kind === kind) ?? null,
}));

const held: CommunityMessage = {
  id: "h1", channel_id: "g", community_id: C, author_id: "u-x", bot: null, body: "This one is going 3x by Friday, get in now before it moves",
  reply_to: null, attachment: null, ticker: null, direction: null, chart_range: null, chart_level: null, publication_id: null, poll_id: null,
  created_at: "2026-12-15T13:58:00Z", edited_at: null, held_at: "2026-12-15T13:58:01Z", held_reason: "pump", hidden_at: null, removed_at: null,
};
const member = (user_id: string, role: CommunityMember["role"], muted_until: string | null = null): CommunityMember => ({
  community_id: C, user_id, role, joined_at: "2026-12-01T10:00:00Z", muted_until, removed_at: null,
});
const AUTHORS = {
  "u-avi": { id: "u-avi", name: "Avi Levin", handle: null, avatarUrl: null },
  "u-noa": { id: "u-noa", name: "Noa Peretz", handle: null, avatarUrl: null },
  "u-dan": { id: "u-dan", name: "Dan Cohen", handle: null, avatarUrl: null },
  "u-x": { id: "u-x", name: "Quick Gains", handle: null, avatarUrl: null },
};

/** Dev-only: the creator's settings and moderation for a 340-member community. */
export default function DevCommunityAdmin() {
  return (
    <DevAppShell>
      <article className="mx-auto w-full max-w-3xl py-10">
        <h1 className="t-headline">Settings</h1>
        <p className="t-meta mt-2">340 members · More opens at 500</p>
        <section className="mt-8">
          <h2 className="t-title mb-4">Details</h2>
          <DetailsForm slug="avis-notes" initial={{ name: "Avi's Notes", about: "Daily notes on semis and AI infrastructure.", tags: ["Semis", "AI"], joinPolicy: "anyone" }} />
        </section>
        <section className="mt-12">
          <h2 className="t-title mb-4">Your rules</h2>
          <RulesForm slug="avis-notes" initial={[{ title: "Stay on topic", body: "Semis, AI and the companies around them." }]} />
        </section>
        <section className="mt-12">
          <h2 className="t-title mb-4">Channels</h2>
          <ChannelsForm slug="avis-notes" offers={OFFERS} tickerRooms={[]} tickerUnlocked={false} customChannels={[]} customUnlocked={false} memberCount={COUNT} />
        </section>
        <h1 className="t-headline mt-16">Moderation</h1>
        <section className="mt-8">
          <h2 className="t-title mb-4">Review</h2>
          <ReviewQueue slug="avis-notes" items={[{ message: held, why: ["Reported by a member"] }]} authors={AUTHORS} staff={{}} />
        </section>
        <section className="mt-12">
          <h2 className="t-title mb-4">Members</h2>
          <MembersList
            slug="avis-notes"
            communityId={C}
            members={[member("u-avi", "owner"), member("u-noa", "mod"), member("u-dan", "member"), member("u-x", "member", "2099-01-01T00:00:00Z")]}
            authors={AUTHORS}
            myRole="owner"
            meId="u-avi"
          />
        </section>
      </article>
    </DevAppShell>
  );
}
