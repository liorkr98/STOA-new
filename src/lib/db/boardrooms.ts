import { createClient } from "@/lib/supabase/server";
import type { ChartRange, Direction, MessageAttachment } from "@/lib/db/communities";

/**
 * Boardrooms (migration 0074): one scroll per creator. Only the creator posts;
 * members reply under a post, ask questions and talk in live nights. One
 * subscription to the creator unlocks the members-only parts. The tables are
 * the community ones from 0071 (a Boardroom is a community in the schema), so
 * every caller sits behind FEATURE_COMMUNITIES.
 *
 * Stances in posts and replies are stored for the future index. Nothing here
 * returns a count, split or share of them, and nothing should.
 */

export type BoardroomKind = "post" | "reply" | "live";

export interface BoardroomMessage {
  id: string;
  community_id: string;
  author_id: string | null;
  kind: BoardroomKind;
  title: string | null;
  body: string;
  members_only: boolean;
  parent_id: string | null;
  live_id: string | null;
  question_id: string | null;
  attachment: MessageAttachment["kind"] | null;
  ticker: string | null;
  direction: Direction | null;
  chart_range: ChartRange | null;
  chart_level: number | null;
  publication_id: string | null;
  poll_id: string | null;
  created_at: string;
  edited_at: string | null;
  held_at: string | null;
  held_reason: string | null;
  hidden_at: string | null;
  removed_at: string | null;
}

export interface LockedPost {
  id: string;
  title: string | null;
  created_at: string;
  attachment: string | null;
}

export interface MessageCounts {
  replies: number;
  likes: number;
  liked: boolean;
}

export interface BoardroomQuestion {
  id: string;
  community_id: string;
  author_id: string;
  body: string;
  created_at: string;
  answered_post_id: string | null;
  hidden_at: string | null;
}

export interface QuestionWithCount extends BoardroomQuestion {
  asked: number;
  mine: boolean;
}

export interface LiveNight {
  id: string;
  community_id: string;
  title: string;
  members_only: boolean;
  scheduled_for: string | null;
  started_at: string | null;
  ended_at: string | null;
  created_at: string;
}

/** What the filter row on a Boardroom shows. */
export type BoardroomFilter = "all" | "answers" | "members";

const MESSAGE_COLUMNS =
  "id, community_id, author_id, kind, title, body, members_only, parent_id, live_id, question_id, attachment, ticker, direction, chart_range, chart_level, publication_id, poll_id, created_at, edited_at, held_at, held_reason, hidden_at, removed_at";
const LIVE_COLUMNS = "id, community_id, title, members_only, scheduled_for, started_at, ended_at, created_at";
const QUESTION_COLUMNS = "id, community_id, author_id, body, created_at, answered_post_id, hidden_at";

type Result = { ok: true } | { ok: false; error: string };

async function currentUserId(supabase: Awaited<ReturnType<typeof createClient>>): Promise<string | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user?.id ?? null;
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

// ---------------------------------------------------------------------------
// Posts
// ---------------------------------------------------------------------------

/**
 * The Boardroom's scroll, newest first. Row level security decides what the
 * reader gets: public posts for anyone, members-only posts for subscribers and
 * staff. Locked posts come separately, as titles only (listLockedPosts).
 */
export async function listPosts(
  communityId: string,
  opts: { filter?: BoardroomFilter; before?: string; limit?: number } = {},
): Promise<BoardroomMessage[]> {
  const supabase = await createClient();
  let q = supabase
    .from("community_messages")
    .select(MESSAGE_COLUMNS)
    .eq("community_id", communityId)
    .eq("kind", "post")
    .is("removed_at", null);
  if (opts.filter === "answers") q = q.not("question_id", "is", null);
  if (opts.filter === "members") q = q.eq("members_only", true);
  if (opts.before) q = q.lt("created_at", opts.before);
  const { data } = await q.order("created_at", { ascending: false }).limit(opts.limit ?? 30);
  return (data ?? []) as BoardroomMessage[];
}

/** Members-only posts the reader cannot open: the title and the time, never the words. */
export async function listLockedPosts(communityId: string, limit = 20): Promise<LockedPost[]> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("community_locked_posts", { p_community: communityId, p_limit: limit });
  return (data ?? []) as LockedPost[];
}

export async function getBoardroomMessage(id: string): Promise<BoardroomMessage | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("community_messages").select(MESSAGE_COLUMNS).eq("id", id).maybeSingle();
  return (data as BoardroomMessage | null) ?? null;
}

/** The newest public post of each listed Boardroom, for the Boardrooms page. */
export async function latestPublicPosts(communityIds: string[]): Promise<Map<string, BoardroomMessage>> {
  const out = new Map<string, BoardroomMessage>();
  if (communityIds.length === 0) return out;
  const supabase = await createClient();
  const { data } = await supabase
    .from("community_messages")
    .select(MESSAGE_COLUMNS)
    .in("community_id", communityIds)
    .eq("kind", "post")
    .eq("members_only", false)
    .is("removed_at", null)
    .is("held_at", null)
    .is("hidden_at", null)
    .order("created_at", { ascending: false })
    .limit(communityIds.length * 4);
  for (const m of (data ?? []) as BoardroomMessage[]) if (!out.has(m.community_id)) out.set(m.community_id, m);
  return out;
}

export async function createPost(input: {
  communityId: string;
  title?: string | null;
  body: string;
  membersOnly?: boolean;
  questionId?: string | null;
  attach?: MessageAttachment | null;
}): Promise<{ message: BoardroomMessage | null; error?: string }> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return { message: null, error: "signed_out" };
  const title = input.title?.trim() || null;
  const { data, error } = await supabase
    .from("community_messages")
    .insert({
      community_id: input.communityId,
      author_id: userId,
      kind: "post",
      title,
      body: input.body.trim(),
      members_only: Boolean(input.membersOnly),
      question_id: input.questionId ?? null,
      ...attachmentColumns(input.attach),
    })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error) return { message: null, error: error.message };
  return { message: data as BoardroomMessage };
}

// ---------------------------------------------------------------------------
// Replies
// ---------------------------------------------------------------------------

export async function listReplies(postId: string, limit = 200): Promise<BoardroomMessage[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("community_messages")
    .select(MESSAGE_COLUMNS)
    .eq("parent_id", postId)
    .eq("kind", "reply")
    .is("removed_at", null)
    .order("created_at", { ascending: true })
    .limit(limit);
  return (data ?? []) as BoardroomMessage[];
}

/** The latest few replies under each post, for the preview on a card. */
export async function latestReplies(postIds: string[], perPost = 2): Promise<Map<string, BoardroomMessage[]>> {
  const out = new Map<string, BoardroomMessage[]>();
  if (postIds.length === 0) return out;
  const supabase = await createClient();
  const { data } = await supabase
    .from("community_messages")
    .select(MESSAGE_COLUMNS)
    .in("parent_id", postIds)
    .eq("kind", "reply")
    .is("removed_at", null)
    .is("hidden_at", null)
    .order("created_at", { ascending: false })
    .limit(postIds.length * 6);
  for (const m of (data ?? []) as BoardroomMessage[]) {
    const list = out.get(m.parent_id!) ?? [];
    if (list.length < perPost) list.push(m);
    out.set(m.parent_id!, list);
  }
  for (const [k, list] of out) out.set(k, list.reverse());
  return out;
}

export async function createReply(input: {
  communityId: string;
  postId: string;
  body: string;
  attach?: MessageAttachment | null;
}): Promise<{ message: BoardroomMessage | null; error?: string }> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return { message: null, error: "signed_out" };
  const { data, error } = await supabase
    .from("community_messages")
    .insert({
      community_id: input.communityId,
      author_id: userId,
      kind: "reply",
      parent_id: input.postId,
      body: input.body.trim(),
      ...attachmentColumns(input.attach),
    })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error) return { message: null, error: error.message };
  return { message: data as BoardroomMessage };
}

// ---------------------------------------------------------------------------
// Counts and likes
// ---------------------------------------------------------------------------

export async function messageCounts(ids: string[]): Promise<Map<string, MessageCounts>> {
  const out = new Map<string, MessageCounts>();
  if (ids.length === 0) return out;
  const supabase = await createClient();
  const { data } = await supabase.rpc("community_message_counts", { p_messages: ids });
  for (const r of (data ?? []) as { message_id: string; replies: number; likes: number; liked: boolean }[]) {
    out.set(r.message_id, { replies: r.replies, likes: r.likes, liked: r.liked });
  }
  return out;
}

export async function setLike(messageId: string, on: boolean): Promise<Result> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return { ok: false, error: "signed_out" };
  const { error } = on
    ? await supabase.from("community_likes").upsert({ message_id: messageId, user_id: userId }, { ignoreDuplicates: true })
    : await supabase.from("community_likes").delete().eq("message_id", messageId).eq("user_id", userId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

// ---------------------------------------------------------------------------
// Questions
// ---------------------------------------------------------------------------

/** Open questions with how many asked the same, most asked first. */
export async function listOpenQuestions(communityId: string, limit = 20): Promise<QuestionWithCount[]> {
  const supabase = await createClient();
  const [{ data: rows }, { data: counts }] = await Promise.all([
    supabase
      .from("community_questions")
      .select(QUESTION_COLUMNS)
      .eq("community_id", communityId)
      .is("answered_post_id", null)
      .is("hidden_at", null)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.rpc("community_question_counts", { p_community: communityId }),
  ]);
  const byId = new Map(
    ((counts ?? []) as { question_id: string; asked: number; mine: boolean }[]).map((c) => [c.question_id, c]),
  );
  return ((rows ?? []) as BoardroomQuestion[])
    .map((q) => ({ ...q, asked: byId.get(q.id)?.asked ?? 1, mine: byId.get(q.id)?.mine ?? false }))
    .sort((a, b) => b.asked - a.asked || b.created_at.localeCompare(a.created_at))
    .slice(0, limit);
}

export async function getQuestionsByIds(ids: string[]): Promise<BoardroomQuestion[]> {
  if (ids.length === 0) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("community_questions").select(QUESTION_COLUMNS).in("id", ids);
  return (data ?? []) as BoardroomQuestion[];
}

export async function askQuestion(communityId: string, body: string): Promise<{ question: BoardroomQuestion | null; error?: string }> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return { question: null, error: "signed_out" };
  const { data, error } = await supabase
    .from("community_questions")
    .insert({ community_id: communityId, author_id: userId, body: body.trim() })
    .select(QUESTION_COLUMNS)
    .single();
  if (error) return { question: null, error: error.message };
  return { question: data as BoardroomQuestion };
}

export async function setMeToo(questionId: string, on: boolean): Promise<Result> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return { ok: false, error: "signed_out" };
  const { error } = on
    ? await supabase.from("community_question_votes").upsert({ question_id: questionId, user_id: userId }, { ignoreDuplicates: true })
    : await supabase.from("community_question_votes").delete().eq("question_id", questionId).eq("user_id", userId);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function hideQuestion(questionId: string): Promise<Result> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("community_hide_question", { p_question: questionId });
  return error ? { ok: false, error: error.message } : { ok: true };
}

// ---------------------------------------------------------------------------
// Live nights
// ---------------------------------------------------------------------------

/** The open live night, the ones coming up and the latest ended ones. */
export async function listLives(communityId: string): Promise<{ open: LiveNight | null; upcoming: LiveNight[]; ended: LiveNight[] }> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("community_lives")
    .select(LIVE_COLUMNS)
    .eq("community_id", communityId)
    .order("created_at", { ascending: false })
    .limit(40);
  const rows = (data ?? []) as LiveNight[];
  const now = Date.now();
  return {
    open: rows.find((l) => l.started_at && !l.ended_at) ?? null,
    upcoming: rows
      .filter((l) => !l.started_at && l.scheduled_for && new Date(l.scheduled_for).getTime() > now - 6 * 3600_000)
      .sort((a, b) => (a.scheduled_for ?? "").localeCompare(b.scheduled_for ?? "")),
    ended: rows.filter((l) => l.ended_at).slice(0, 10),
  };
}

/** Every live night that is on right now, across Boardrooms. */
export async function listOpenLives(limit = 12): Promise<LiveNight[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("community_lives")
    .select(LIVE_COLUMNS)
    .not("started_at", "is", null)
    .is("ended_at", null)
    .order("started_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as LiveNight[];
}

export async function getLive(id: string): Promise<LiveNight | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("community_lives").select(LIVE_COLUMNS).eq("id", id).maybeSingle();
  return (data as LiveNight | null) ?? null;
}

/** Creator only. `startNow` opens it at once; otherwise it is announced for `scheduledFor`. */
export async function createLive(input: {
  communityId: string;
  title: string;
  membersOnly?: boolean;
  scheduledFor?: string | null;
  startNow?: boolean;
}): Promise<{ live: LiveNight | null; error?: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("community_lives")
    .insert({
      community_id: input.communityId,
      title: input.title.trim(),
      members_only: Boolean(input.membersOnly),
      scheduled_for: input.scheduledFor ?? null,
      started_at: input.startNow ? new Date().toISOString() : null,
    })
    .select(LIVE_COLUMNS)
    .single();
  if (error) return { live: null, error: error.message };
  return { live: data as LiveNight };
}

/** Creator only. The database stamps the time. */
export async function setLiveState(id: string, state: "start" | "end"): Promise<Result> {
  const supabase = await createClient();
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("community_lives")
    .update(state === "start" ? { started_at: now } : { ended_at: now })
    .eq("id", id);
  return error ? { ok: false, error: error.message } : { ok: true };
}

export async function listLiveMessages(liveId: string, limit = 200): Promise<BoardroomMessage[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("community_messages")
    .select(MESSAGE_COLUMNS)
    .eq("live_id", liveId)
    .eq("kind", "live")
    .order("created_at", { ascending: false })
    .limit(limit);
  return ((data ?? []) as BoardroomMessage[]).reverse();
}

export async function sendLiveMessage(input: {
  communityId: string;
  liveId: string;
  body: string;
  attach?: MessageAttachment | null;
}): Promise<{ message: BoardroomMessage | null; error?: string }> {
  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return { message: null, error: "signed_out" };
  const { data, error } = await supabase
    .from("community_messages")
    .insert({
      community_id: input.communityId,
      author_id: userId,
      kind: "live",
      live_id: input.liveId,
      body: input.body.trim(),
      ...attachmentColumns(input.attach),
    })
    .select(MESSAGE_COLUMNS)
    .single();
  if (error) return { message: null, error: error.message };
  return { message: data as BoardroomMessage };
}

/** How many people took part in a live night, for its recap line. */
export async function liveTurnout(liveId: string): Promise<number> {
  const supabase = await createClient();
  const { data } = await supabase.from("community_messages").select("author_id").eq("live_id", liveId).limit(2000);
  return new Set((data ?? []).map((r) => r.author_id as string | null).filter(Boolean)).size;
}

// ---------------------------------------------------------------------------
// What is new
// ---------------------------------------------------------------------------

/** New posts since the reader last looked, per Boardroom they sit in. */
export async function newPostCounts(): Promise<Map<string, number>> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("community_new_counts");
  return new Map(((data ?? []) as { community_id: string; new_posts: number }[]).map((r) => [r.community_id, r.new_posts]));
}

export async function markSeen(communityId: string): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc("community_mark_seen", { p_community: communityId });
}
