import type { CommunityChannel, CommunityMessage, CommunityRole } from "@/lib/db/communities";

/** What the chat needs to show a person beside a message. */
export interface ChatAuthor {
  id: string;
  name: string;
  handle: string | null;
  avatarUrl: string | null;
}

export const TICKER_PATTERN = /^[A-Z0-9.=^-]{1,12}$/;

/** Who may write in a channel, mirroring the database's insert rules. */
export function composerState(
  channel: Pick<CommunityChannel, "kind">,
  role: CommunityRole,
  mutedUntil: string | null,
  now: number = Date.now(),
): { canPost: true } | { canPost: false; reason: string } {
  if (channel.kind === "best_of") return { canPost: false, reason: "Best of is filled by the creator and moderators saving messages." };
  if (["announcements", "insights", "live_events"].includes(channel.kind) && role !== "owner") {
    return { canPost: false, reason: "Only the creator posts in this channel." };
  }
  if (mutedUntil && Date.parse(mutedUntil) > now) {
    const until = new Date(mutedUntil).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
    return { canPost: false, reason: `You are muted until ${until}.` };
  }
  return { canPost: true };
}

/** Oldest first, no duplicates: the order the chat renders. */
export function mergeMessages(current: CommunityMessage[], incoming: CommunityMessage[]): CommunityMessage[] {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
}

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** A Stoa post link (or a bare id) to the publication id it names. */
export function publicationIdFrom(input: string): string | null {
  const m = UUID.exec(input.trim());
  return m ? m[0].toLowerCase() : null;
}
