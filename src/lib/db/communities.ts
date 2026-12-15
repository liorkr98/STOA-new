import { createClient } from "@/lib/supabase/server";

/**
 * Communities: the only place community data is read or written. The tables
 * come from migration 0071 (a draft until it is applied), so every caller sits
 * behind FEATURE_COMMUNITIES. RLS and triggers enforce the rules: 100 Stoa
 * followers to open, unlocks by member count, members-only chat, muted
 * members cannot post, staff-only moderation.
 *
 * Stances in messages are stored for the future index. Nothing here returns a
 * count, split or share of them, and nothing should.
 */

export type CommunityRole = "owner" | "mod" | "member";
export type JoinPolicy = "anyone" | "subscribers";
export type ChannelKind =
  | "general"
  | "announcements"
  | "lounge"
  | "insights"
  | "ticker"
  | "best_of"
  | "live_events"
  | "custom";
export type Attachment = "stance" | "ticker" | "chart" | "post" | "poll";
export type Direction = "long" | "short" | "hold";
export type ChartRange = "1D" | "1W" | "1M" | "1Y";
export type HeldReason = "pump" | "link" | "advice" | "impersonation" | "new_account";
export type ModerationAction = "keep" | "hide" | "unhide" | "remove";

export interface Community {
  id: string;
  owner_id: string;
  slug: string;
  name: string;
  about: string;
  tags: string[];
  founding: boolean;
  join_policy: JoinPolicy;
  member_count: number;
  created_at: string;
  archived_at: string | null;
}

export interface CommunityOwnRule {
  id: string;
  community_id: string;
  position: number;
  title: string;
  body: string;
}

export interface CommunityChannel {
  id: string;
  community_id: string;
  kind: ChannelKind;
  name: string;
  ticker: string | null;
  enabled: boolean;
  position: number;
}

export interface CommunityMember {
  community_id: string;
  user_id: string;
  role: CommunityRole;
  joined_at: string;
  muted_until: string | null;
  removed_at: string | null;
}

export interface CommunityMessage {
  id: string;
  channel_id: string;
  community_id: string;
  author_id: string | null;
  bot: string | null;
  body: string;
  reply_to: string | null;
  attachment: Attachment | null;
  ticker: string | null;
  direction: Direction | null;
  chart_range: ChartRange | null;
  chart_level: number | null;
  publication_id: string | null;
  poll_id: string | null;
  created_at: string;
  edited_at: string | null;
  held_at: string | null;
  held_reason: HeldReason | null;
  hidden_at: string | null;
  removed_at: string | null;
}

export interface CommunityReport {
  id: string;
  message_id: string;
  community_id: string;
  reporter_id: string;
  sent_to: "community" | "stoa";
  reason: string | null;
  created_at: string;
  resolved_at: string | null;
  resolution: "kept" | "hidden" | "removed" | null;
}

/** One message's optional attachment, as the composer's Attach sheet builds it. */
export type MessageAttachment =
  | { kind: "stance"; ticker: string; direction: Direction }
  | { kind: "ticker"; ticker: string }
  | { kind: "chart"; ticker: string; range: ChartRange; level?: number | null }
  | { kind: "post"; publicationId: string }
  | { kind: "poll"; pollId: string };

export type CommunitySort = "popular" | "new" | "founding";

const COMMUNITY_COLUMNS =
  "id, owner_id, slug, name, about, tags, founding, join_policy, member_count, created_at, archived_at";
const MESSAGE_COLUMNS =
  "id, channel_id, community_id, author_id, bot, body, reply_to, attachment, ticker, direction, chart_range, chart_level, publication_id, poll_id, created_at, edited_at, held_at, held_reason, hidden_at, removed_at";
const CHANNEL_COLUMNS = "id, community_id, kind, name, ticker, enabled, position";

async function currentUserId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
}

// ---------------------------------------------------------------------------
// Finding communities
// ---------------------------------------------------------------------------

export async function listCommunities(opts: {
  sort?: CommunitySort;
  tag?: string;
  query?: string;
  limit?: number;
} = {}): Promise<Community[]> {
  const supabase = await createClient();
  let q = supabase.from("communities").select(COMMUNITY_COLUMNS).is("archived_at", null);
  if (opts.sort === "founding") q = q.eq("founding", true);
  if (opts.tag) q = q.contains("tags", [opts.tag]);
  if (opts.query) {
    const term = opts.query.replace(/[%,()]/g, " ").trim();
    if (term) q = q.ilike("name", `%${term}%`);
  }
  q = opts.sort === "new"
    ? q.order("created_at", { ascending: false })
    : q.order("member_count", { ascending: false });
  const { data } = await q.limit(opts.limit ?? 30);
  return (data ?? []) as Community[];
}

export async function getCommunityBySlug(slug: string): Promise<Community | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("communities").select(COMMUNITY_COLUMNS).eq("slug", slug).maybeSingle();
  return (data as Community | null) ?? null;
}

export async function getCommunityByOwner(ownerId: string): Promise<Community | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("communities").select(COMMUNITY_COLUMNS).eq("owner_id", ownerId).maybeSingle();
  return (data as Community | null) ?? null;
}

export async function listMyCommunities(): Promise<(Community & { role: CommunityRole })[]> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return [];
  const { data } = await supabase
    .from("community_members")
    .select(`role, communities (${COMMUNITY_COLUMNS})`)
    .eq("user_id", userId)
    .is("removed_at", null);
  return (data ?? [])
    .map((row) => {
      const c = (Array.isArray(row.communities) ? row.communities[0] : row.communities) as Community | null;
      return c ? { ...c, role: row.role as CommunityRole } : null;
    })
    .filter((c): c is Community & { role: CommunityRole } => c !== null);
}

export async function listOwnRules(communityId: string): Promise<CommunityOwnRule[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("community_rules")
    .select("id, community_id, position, title, body")
    .eq("community_id", communityId)
    .order("position");
  return (data ?? []) as CommunityOwnRule[];
}

export async function listChannels(communityId: string, opts: { includeDisabled?: boolean } = {}): Promise<CommunityChannel[]> {
  const supabase = await createClient();
  let q = supabase.from("community_channels").select(CHANNEL_COLUMNS).eq("community_id", communityId);
  if (!opts.includeDisabled) q = q.eq("enabled", true);
  const { data } = await q.order("position").order("name");
  return (data ?? []) as CommunityChannel[];
}

/** Pinned messages: the only chat a non-member sees. */
export async function listPinned(communityId: string, limit = 10): Promise<CommunityMessage[]> {
  const supabase = await createClient();
  const { data: pins } = await supabase
    .from("community_pins")
    .select("message_id")
    .eq("community_id", communityId)
    .order("pinned_at", { ascending: false })
    .limit(limit);
  const ids = (pins ?? []).map((p) => p.message_id as string);
  if (ids.length === 0) return [];
  const { data } = await supabase.from("community_messages").select(MESSAGE_COLUMNS).in("id", ids);
  const byId = new Map((data ?? []).map((m) => [m.id as string, m as CommunityMessage]));
  return ids.map((id) => byId.get(id)).filter((m): m is CommunityMessage => Boolean(m));
}

// ---------------------------------------------------------------------------
// Membership
// ---------------------------------------------------------------------------

/** The reader's own membership row, or null. A removed row is returned so the page can say so. */
export async function getMyMembership(communityId: string): Promise<CommunityMember | null> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return null;
  const { data } = await supabase
    .from("community_members")
    .select("community_id, user_id, role, joined_at, muted_until, removed_at")
    .eq("community_id", communityId)
    .eq("user_id", userId)
    .maybeSingle();
  return (data as CommunityMember | null) ?? null;
}

/** Join by accepting Stoa's rules and the creator's. */
export async function joinCommunity(communityId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return { ok: false, error: "signed_out" };
  const { error } = await supabase.from("community_members").insert({
    community_id: communityId,
    user_id: userId,
    rules_accepted_at: new Date().toISOString(),
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function leaveCommunity(communityId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return { ok: false, error: "signed_out" };
  const { error } = await supabase
    .from("community_members")
    .delete()
    .eq("community_id", communityId)
    .eq("user_id", userId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function listMembers(communityId: string, limit = 200): Promise<CommunityMember[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("community_members")
    .select("community_id, user_id, role, joined_at, muted_until, removed_at")
    .eq("community_id", communityId)
    .is("removed_at", null)
    .order("joined_at", { ascending: true })
    .limit(limit);
  return (data ?? []) as CommunityMember[];
}

// ---------------------------------------------------------------------------
// Opening and running a community (creator)
// ---------------------------------------------------------------------------

export async function openCommunity(input: {
  slug: string;
  name: string;
  about?: string;
  tags?: string[];
  joinPolicy?: JoinPolicy;
}): Promise<{ community: Community | null; error?: string }> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return { community: null, error: "signed_out" };
  const { data, error } = await supabase
    .from("communities")
    .insert({
      owner_id: userId,
      slug: input.slug,
      name: input.name,
      about: input.about ?? "",
      tags: (input.tags ?? []).slice(0, 5),
      join_policy: input.joinPolicy ?? "anyone",
    })
    .select(COMMUNITY_COLUMNS)
    .single();
  if (error) return { community: null, error: error.message };
  return { community: data as Community };
}

export async function updateCommunity(
  communityId: string,
  patch: Partial<Pick<Community, "slug" | "name" | "about" | "tags" | "join_policy">>,
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const clean = { ...patch, ...(patch.tags ? { tags: patch.tags.slice(0, 5) } : {}) };
  const { error } = await supabase.from("communities").update(clean).eq("id", communityId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function archiveCommunity(communityId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("communities")
    .update({ archived_at: new Date().toISOString() })
    .eq("id", communityId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

/** Replaces the creator's own rules, in order. */
export async function saveOwnRules(
  communityId: string,
  rules: { title: string; body: string }[],
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error: delError } = await supabase.from("community_rules").delete().eq("community_id", communityId);
  if (delError) return { ok: false, error: delError.message };
  if (rules.length === 0) return { ok: true };
  const { error } = await supabase.from("community_rules").insert(
    rules.slice(0, 20).map((r, i) => ({ community_id: communityId, position: i, title: r.title, body: r.body })),
  );
  return error ? { ok: false, error: error.message } : { ok: true };
}

/** Adds a channel. The database refuses a kind the community has not unlocked. */
export async function addChannel(
  communityId: string,
  input: { kind: ChannelKind; name: string; ticker?: string | null; position?: number },
): Promise<{ channel: CommunityChannel | null; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("community_channels")
    .insert({
      community_id: communityId,
      kind: input.kind,
      name: input.name,
      ticker: input.kind === "ticker" ? (input.ticker ?? "").toUpperCase() : null,
      position: input.position ?? 0,
    })
    .select(CHANNEL_COLUMNS)
    .single();
  if (error) return { channel: null, error: error.message };
  return { channel: data as CommunityChannel };
}

export async function updateChannel(
  channelId: string,
  patch: Partial<Pick<CommunityChannel, "name" | "enabled" | "position">>,
): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.from("community_channels").update(patch).eq("id", channelId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------

/** Newest first. Pass `before` (a created_at) to page back. */
export async function listMessages(
  channelId: string,
  opts: { before?: string; limit?: number } = {},
): Promise<CommunityMessage[]> {
  const supabase = await createClient();
  let q = supabase.from("community_messages").select(MESSAGE_COLUMNS).eq("channel_id", channelId);
  if (opts.before) q = q.lt("created_at", opts.before);
  const { data } = await q.order("created_at", { ascending: false }).limit(opts.limit ?? 50);
  return (data ?? []) as CommunityMessage[];
}

function attachmentColumns(a: MessageAttachment | null | undefined): Record<string, unknown> {
  if (!a) return {};
  switch (a.kind) {
    case "stance":
      return { attachment: "stance", ticker: a.ticker.toUpperCase(), direction: a.direction };
    case "ticker":
      return { attachment: "ticker", ticker: a.ticker.toUpperCase() };
    case "chart":
      return { attachment: "chart", ticker: a.ticker.toUpperCase(), chart_range: a.range, chart_level: a.level ?? null };
    case "post":
      return { attachment: "post", publication_id: a.publicationId };
    case "poll":
      return { attachment: "poll", poll_id: a.pollId };
  }
}

export async function postMessage(input: {
  communityId: string;
  channelId: string;
  body: string;
  replyTo?: string | null;
  attach?: MessageAttachment | null;
}): Promise<{ message: CommunityMessage | null; error?: string }> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return { message: null, error: "signed_out" };
  const { data, error } = await supabase
    .from("community_messages")
    .insert({
      community_id: input.communityId,
      channel_id: input.channelId,
      author_id: userId,
      body: input.body.trim(),
      reply_to: input.replyTo ?? null,
      ...attachmentColumns(input.attach),
    })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error) return { message: null, error: error.message };
  return { message: data as CommunityMessage };
}

/** Only the text can change; the attachment and its stance stay as posted. */
export async function editMessage(messageId: string, body: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.from("community_messages").update({ body: body.trim() }).eq("id", messageId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function reportMessage(input: {
  messageId: string;
  communityId: string;
  sentTo?: "community" | "stoa";
  reason?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return { ok: false, error: "signed_out" };
  const { error } = await supabase.from("community_reports").insert({
    message_id: input.messageId,
    community_id: input.communityId,
    reporter_id: userId,
    sent_to: input.sentTo ?? "community",
    reason: input.reason ?? null,
  });
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function listBestOf(communityId: string, limit = 50): Promise<(CommunityMessage & { topic: string | null })[]> {
  const supabase = await createClient();
  const { data: saved } = await supabase
    .from("community_best_of")
    .select("message_id, topic")
    .eq("community_id", communityId)
    .order("saved_at", { ascending: false })
    .limit(limit);
  const rows = saved ?? [];
  if (rows.length === 0) return [];
  const { data } = await supabase
    .from("community_messages")
    .select(MESSAGE_COLUMNS)
    .in("id", rows.map((r) => r.message_id as string));
  const byId = new Map((data ?? []).map((m) => [m.id as string, m as CommunityMessage]));
  return rows
    .map((r) => {
      const m = byId.get(r.message_id as string);
      return m ? { ...m, topic: (r.topic as string | null) ?? null } : null;
    })
    .filter((m): m is CommunityMessage & { topic: string | null } => m !== null);
}

// ---------------------------------------------------------------------------
// Moderation (creator and moderators; the database checks the role)
// ---------------------------------------------------------------------------

/** The review queue: messages the Guard bot held, and open member reports. */
export async function listReviewQueue(communityId: string): Promise<{
  held: CommunityMessage[];
  reports: CommunityReport[];
}> {
  const supabase = await createClient();
  const [{ data: held }, { data: reports }] = await Promise.all([
    supabase
      .from("community_messages")
      .select(MESSAGE_COLUMNS)
      .eq("community_id", communityId)
      .not("held_at", "is", null)
      .is("removed_at", null)
      .order("held_at", { ascending: true }),
    supabase
      .from("community_reports")
      .select("id, message_id, community_id, reporter_id, sent_to, reason, created_at, resolved_at, resolution")
      .eq("community_id", communityId)
      .is("resolved_at", null)
      .order("created_at", { ascending: true }),
  ]);
  return { held: (held ?? []) as CommunityMessage[], reports: (reports ?? []) as CommunityReport[] };
}

async function rpc(name: string, args: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc(name, args);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export function moderateMessage(messageId: string, action: ModerationAction) {
  return rpc("community_moderate_message", { p_message: messageId, p_action: action });
}

/** Mutes for `hours` (0 lifts a mute, at most 720). */
export function muteMember(communityId: string, userId: string, hours: number) {
  return rpc("community_mute", { p_community: communityId, p_user: userId, p_hours: hours });
}

export function removeMember(communityId: string, userId: string) {
  return rpc("community_remove_member", { p_community: communityId, p_user: userId });
}

/** Owner only: make someone a moderator, or back to a member. */
export function setMemberRole(communityId: string, userId: string, role: "mod" | "member") {
  return rpc("community_set_role", { p_community: communityId, p_user: userId, p_role: role });
}

export function pinMessage(messageId: string, on: boolean) {
  return rpc("community_pin", { p_message: messageId, p_on: on });
}

export function saveToBestOf(messageId: string, on: boolean, topic?: string | null) {
  return rpc("community_save_best_of", { p_message: messageId, p_topic: topic ?? null, p_on: on });
}

// ---------------------------------------------------------------------------
// For the reader
// ---------------------------------------------------------------------------

/** Whether the reader holds an active subscription to the community's creator. */
export async function isSubscriberOf(communityId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("community_is_subscriber", { p_community: communityId });
  return data === true;
}

/** Communities of creators the reader follows first, then the rest by size. */
export async function listCommunitiesForYou(followedOwnerIds: string[], limit = 30): Promise<Community[]> {
  const popular = await listCommunities({ sort: "popular", limit: limit * 2 });
  const followed = new Set(followedOwnerIds);
  const first = popular.filter((c) => followed.has(c.owner_id));
  const rest = popular.filter((c) => !followed.has(c.owner_id));
  return [...first, ...rest].slice(0, limit);
}

/** The most used creator tags among the listed communities, for the filter row. */
export function topTags(communities: Community[], limit = 10): string[] {
  const counts = new Map<string, number>();
  for (const c of communities) for (const t of c.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, limit).map(([t]) => t);
}

/** The creator and moderators, for the role labels in the chat. */
export async function listStaff(communityId: string): Promise<{ user_id: string; role: CommunityRole }[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("community_members")
    .select("user_id, role")
    .eq("community_id", communityId)
    .in("role", ["owner", "mod"])
    .is("removed_at", null);
  return (data ?? []) as { user_id: string; role: CommunityRole }[];
}

export async function getChannel(channelId: string): Promise<CommunityChannel | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("community_channels").select(CHANNEL_COLUMNS).eq("id", channelId).maybeSingle();
  return (data as CommunityChannel | null) ?? null;
}

export async function getMessagesByIds(ids: string[]): Promise<CommunityMessage[]> {
  if (ids.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("community_messages").select(MESSAGE_COLUMNS).in("id", ids);
  return (data ?? []) as CommunityMessage[];
}

export async function listPinnedIds(communityId: string): Promise<string[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("community_pins").select("message_id").eq("community_id", communityId);
  return (data ?? []).map((p) => p.message_id as string);
}
