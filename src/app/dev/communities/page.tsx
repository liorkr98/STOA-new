import { DevAppShell } from "@/app/dev/_app-shell";
import { Room } from "@/components/communities/room/room";
import { STOA_RULES } from "@/lib/communities/rules";
import type { CommunityChannel, CommunityMessage } from "@/lib/db/communities";

const C = "00000000-0000-4000-8000-0000000000c1";
const ch = (id: string, kind: CommunityChannel["kind"], name: string, ticker: string | null = null, position = 0): CommunityChannel => ({
  id,
  community_id: C,
  kind,
  name,
  ticker,
  enabled: true,
  position,
});
const CHANNELS = [
  ch("ch-general", "general", "general"),
  ch("ch-ann", "announcements", "announcements", null, 1),
  ch("ch-lounge", "lounge", "subscriber lounge", null, 2),
  ch("ch-nvda", "ticker", "NVDA", "NVDA", 3),
];

const AUTHORS = [
  { id: "u-avi", name: "Avi Levin", handle: null, avatarUrl: null },
  { id: "u-noa", name: "Noa Peretz", handle: null, avatarUrl: null },
  { id: "u-dan", name: "Dan Cohen", handle: null, avatarUrl: null },
  { id: "u-me", name: "You", handle: null, avatarUrl: null },
];

let n = 0;
function msg(author: string, at: string, body: string, extra: Partial<CommunityMessage> = {}): CommunityMessage {
  n += 1;
  return {
    id: `m-${n}`,
    channel_id: "ch-general",
    community_id: C,
    author_id: author,
    bot: null,
    body,
    reply_to: null,
    attachment: null,
    ticker: null,
    direction: null,
    chart_range: null,
    chart_level: null,
    publication_id: null,
    poll_id: null,
    created_at: at,
    edited_at: null,
    held_at: null,
    held_reason: null,
    hidden_at: null,
    removed_at: null,
    ...extra,
  };
}

const MESSAGES = [
  msg("u-avi", "2026-12-14T16:02:00Z", "Morning all. Earnings week: I'll post my notes on the big three before each print."),
  msg("u-noa", "2026-12-14T16:05:00Z", "Thanks Avi. Anyone watching the data center capex numbers?"),
  msg("u-dan", "2026-12-15T13:40:00Z", "Still leaning this way into the print, margins look fine to me.", {
    attachment: "stance",
    ticker: "NVDA",
    direction: "long",
  }),
  msg("u-avi", "2026-12-15T13:44:00Z", "Here is the last month for context.", { attachment: "chart", ticker: "NVDA", chart_range: "1M" }),
  msg("u-noa", "2026-12-15T13:51:00Z", "", { hidden_at: "2026-12-15T13:52:00Z" }),
  msg("u-me", "2026-12-15T13:58:00Z", "Check this out, 3x guaranteed", { held_at: "2026-12-15T13:58:01Z", held_reason: "pump" }),
  msg("u-dan", "2026-12-15T14:01:00Z", "Watching this one too.", { attachment: "ticker", ticker: "AMD", edited_at: "2026-12-15T14:02:00Z" }),
];

/** Dev-only: inside a 340-member community, as a member (or ?as=owner, as its creator). */
export default async function DevCommunityRoom({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  const { as } = await searchParams;
  const role = as === "owner" ? "owner" : "member";
  const meId = role === "owner" ? "u-avi" : "u-me";
  return (
    <DevAppShell>
      <div className="mx-auto h-full w-full max-w-[var(--w-wide)]">
        <Room
          community={{
            id: C,
            slug: "avis-notes",
            name: "Avi's Notes",
            about: "Daily notes on semis and AI infrastructure. Questions welcome, advice is not given.",
            tags: ["Semis", "AI", "Earnings"],
            founding: false,
            memberCount: 340,
          }}
          channels={CHANNELS}
          channel={CHANNELS[0]}
          me={{ id: meId, role, mutedUntil: null }}
          initialMessages={MESSAGES}
          initialAuthors={AUTHORS}
          staff={{ "u-avi": "owner", "u-noa": "mod" }}
          pinned={[MESSAGES[0]]}
          bestOf={null}
          stoaRules={STOA_RULES}
          ownRules={[{ title: "Stay on topic", body: "Semis, AI and the companies around them." }]}
          pinnedIds={[MESSAGES[0].id]}
          polls={[]}
          bestOfOpen={false}
          canPoll={role === "owner"}
        />
      </div>
    </DevAppShell>
  );
}
