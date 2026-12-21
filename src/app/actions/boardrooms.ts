"use server";

import { revalidatePath } from "next/cache";
import { communitiesOnForSession } from "@/lib/communities/access";
import { publicationIdFrom, TICKER_PATTERN } from "@/lib/communities/chat";
import { getCommunityBySlug, type ChartRange, type Direction, type MessageAttachment } from "@/lib/db/communities";
import {
  askQuestion,
  createLive,
  createPost,
  createReply,
  getBoardroomMessage,
  getLive,
  hideQuestion,
  sendLiveMessage,
  setLike,
  setLiveState,
  setMeToo,
  type BoardroomMessage,
} from "@/lib/db/boardrooms";
import { getProfilesByIds } from "@/lib/db/profiles";
import { createPoll, deletePoll } from "@/lib/db/polls";
import { toChatAuthor, type ChatAuthor } from "@/lib/communities/authors";

type Done = { ok: true } | { ok: false; error: string };
type Sent = { ok: true; message: BoardroomMessage } | { ok: false; error: string };

const OFF = "Boardrooms are not available.";

function friendly(raw: string | undefined): string {
  if (!raw) return "That didn't send. Try again.";
  if (raw === "signed_out") return "Sign in first.";
  if (raw.includes("muted")) return "You are muted in this Boardroom for now.";
  if (raw.includes("only the creator")) return "Only the creator posts in a Boardroom.";
  if (raw.includes("join the Boardroom")) return "Join the Boardroom first.";
  if (raw.includes("subscribe")) return "This part is for members who subscribe.";
  if (raw.includes("not on")) return "This live night has ended.";
  if (raw.includes("ended")) return "This live night has ended.";
  if (raw.includes("one_open")) return "You already have a live night on.";
  if (raw.includes("breaks the Boardroom rules")) return "That question breaks the Boardroom rules.";
  if (raw.includes("check constraint")) return "Check the length and try again.";
  return "That didn't work. Try again.";
}

function refresh(slug: string) {
  revalidatePath(`/boardrooms/${slug}`);
  revalidatePath("/boardrooms");
}

/** The attachment a client sent, checked again on the server. */
export type AttachInput =
  | { kind: "stance"; ticker: string; direction: Direction }
  | { kind: "ticker"; ticker: string }
  | { kind: "chart"; ticker: string; range: ChartRange }
  | { kind: "post"; link: string }
  | { kind: "poll"; question: string; options: string[] };

async function resolveAttach(input: AttachInput | null | undefined): Promise<
  { attach: MessageAttachment | null; pollId: string | null } | { error: string }
> {
  if (!input) return { attach: null, pollId: null };
  switch (input.kind) {
    case "stance":
    case "ticker":
    case "chart": {
      const ticker = input.ticker.trim().toUpperCase().replace(/^\$/, "");
      if (!TICKER_PATTERN.test(ticker)) return { error: "That ticker doesn't look right." };
      if (input.kind === "stance") {
        if (!["long", "short", "hold"].includes(input.direction)) return { error: "Pick long, short or hold." };
        return { attach: { kind: "stance", ticker, direction: input.direction }, pollId: null };
      }
      if (input.kind === "chart") {
        if (!["1D", "1W", "1M", "1Y"].includes(input.range)) return { error: "Pick a range." };
        return { attach: { kind: "chart", ticker, range: input.range }, pollId: null };
      }
      return { attach: { kind: "ticker", ticker }, pollId: null };
    }
    case "post": {
      const id = publicationIdFrom(input.link);
      if (!id) return { error: "Paste a link to a Stoa video, brief or thesis." };
      return { attach: { kind: "post", publicationId: id }, pollId: null };
    }
    case "poll": {
      const question = input.question.trim().slice(0, 200);
      const options = input.options.map((o) => o.trim().slice(0, 80)).filter(Boolean).slice(0, 4);
      if (!question) return { error: "Ask the poll's question." };
      if (options.length < 2) return { error: "Give at least two options." };
      const pollId = await createPoll({ question, kind: "choice", options });
      if (!pollId) return { error: "The poll didn't save. Try again." };
      return { attach: { kind: "poll", pollId }, pollId };
    }
  }
}

// ---------------------------------------------------------------------------
// The creator
// ---------------------------------------------------------------------------

export async function createPostAction(input: {
  slug: string;
  title: string;
  body: string;
  membersOnly: boolean;
  questionId?: string | null;
  attach?: AttachInput | null;
}): Promise<Sent> {
  if (!(await communitiesOnForSession())) return { ok: false, error: OFF };
  const community = await getCommunityBySlug(input.slug);
  if (!community) return { ok: false, error: OFF };
  const title = input.title.trim().slice(0, 140);
  const body = input.body.trim().slice(0, 4000);
  if (title && title.length < 2) return { ok: false, error: "Make the title a little longer." };
  const resolved = await resolveAttach(input.attach);
  if ("error" in resolved) return { ok: false, error: resolved.error };
  if (!body && !resolved.attach) return { ok: false, error: "Write something first." };
  const res = await createPost({
    communityId: community.id,
    title: title || null,
    body,
    membersOnly: input.membersOnly,
    questionId: input.questionId ?? null,
    attach: resolved.attach,
  });
  if (!res.message) {
    if (resolved.pollId) await deletePoll(resolved.pollId);
    return { ok: false, error: friendly(res.error) };
  }
  refresh(input.slug);
  return { ok: true, message: res.message };
}

export async function hideQuestionAction(slug: string, questionId: string): Promise<Done> {
  if (!(await communitiesOnForSession())) return { ok: false, error: OFF };
  const res = await hideQuestion(questionId);
  if (!res.ok) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  return { ok: true };
}

export async function createLiveAction(input: {
  slug: string;
  title: string;
  membersOnly: boolean;
  startNow: boolean;
  scheduledFor?: string | null;
}): Promise<{ ok: true; liveId: string } | { ok: false; error: string }> {
  if (!(await communitiesOnForSession())) return { ok: false, error: OFF };
  const community = await getCommunityBySlug(input.slug);
  if (!community) return { ok: false, error: OFF };
  const title = input.title.trim().slice(0, 120);
  if (title.length < 2) return { ok: false, error: "Give the live night a name." };
  let scheduledFor: string | null = null;
  if (!input.startNow) {
    const t = input.scheduledFor ? Date.parse(input.scheduledFor) : NaN;
    if (Number.isNaN(t) || t < Date.now()) return { ok: false, error: "Pick a time in the future." };
    scheduledFor = new Date(t).toISOString();
  }
  const res = await createLive({
    communityId: community.id,
    title,
    membersOnly: input.membersOnly,
    scheduledFor,
    startNow: input.startNow,
  });
  if (!res.live) return { ok: false, error: friendly(res.error) };
  refresh(input.slug);
  return { ok: true, liveId: res.live.id };
}

export async function setLiveStateAction(slug: string, liveId: string, state: "start" | "end"): Promise<Done> {
  if (!(await communitiesOnForSession())) return { ok: false, error: OFF };
  const res = await setLiveState(liveId, state);
  if (!res.ok) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  revalidatePath(`/boardrooms/${slug}/live/${liveId}`);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

export async function replyAction(input: { slug: string; postId: string; body: string; attach?: AttachInput | null }): Promise<Sent> {
  if (!(await communitiesOnForSession())) return { ok: false, error: OFF };
  const post = await getBoardroomMessage(input.postId);
  if (!post || post.kind !== "post") return { ok: false, error: "That post is gone." };
  if (input.attach?.kind === "poll") return { ok: false, error: "Only the creator adds a poll." };
  const resolved = await resolveAttach(input.attach);
  if ("error" in resolved) return { ok: false, error: resolved.error };
  const body = input.body.trim().slice(0, 2000);
  if (!body && !resolved.attach) return { ok: false, error: "Write something first." };
  const res = await createReply({ communityId: post.community_id, postId: post.id, body, attach: resolved.attach });
  if (!res.message) return { ok: false, error: friendly(res.error) };
  revalidatePath(`/boardrooms/${input.slug}/p/${post.id}`);
  return { ok: true, message: res.message };
}

export async function likeAction(messageId: string, on: boolean): Promise<Done> {
  if (!(await communitiesOnForSession())) return { ok: false, error: OFF };
  const res = await setLike(messageId, on);
  return res.ok ? { ok: true } : { ok: false, error: friendly(res.error) };
}

export async function askAction(slug: string, body: string): Promise<Done> {
  if (!(await communitiesOnForSession())) return { ok: false, error: OFF };
  const community = await getCommunityBySlug(slug);
  if (!community) return { ok: false, error: OFF };
  const text = body.trim();
  if (text.length < 5) return { ok: false, error: "Ask a full question." };
  if (text.length > 300) return { ok: false, error: "Keep it under 300 characters." };
  const res = await askQuestion(community.id, text);
  if (!res.question) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  return { ok: true };
}

export async function meTooAction(slug: string, questionId: string, on: boolean): Promise<Done> {
  if (!(await communitiesOnForSession())) return { ok: false, error: OFF };
  const res = await setMeToo(questionId, on);
  if (!res.ok) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  return { ok: true };
}

export async function liveMessageAction(input: { liveId: string; body: string; attach?: AttachInput | null }): Promise<Sent> {
  if (!(await communitiesOnForSession())) return { ok: false, error: OFF };
  const live = await getLive(input.liveId);
  if (!live || !live.started_at || live.ended_at) return { ok: false, error: "This live night has ended." };
  if (input.attach?.kind === "poll") return { ok: false, error: "Polls go on posts." };
  const resolved = await resolveAttach(input.attach);
  if ("error" in resolved) return { ok: false, error: resolved.error };
  const body = input.body.trim().slice(0, 1000);
  if (!body && !resolved.attach) return { ok: false, error: "Write something first." };
  const res = await sendLiveMessage({ communityId: live.community_id, liveId: live.id, body, attach: resolved.attach });
  if (!res.message) return { ok: false, error: friendly(res.error) };
  return { ok: true, message: res.message };
}

/** Names and faces for people a live page has not seen yet. */
export async function boardroomAuthorsAction(ids: string[]): Promise<ChatAuthor[]> {
  if (!(await communitiesOnForSession()) || ids.length === 0) return [];
  return (await getProfilesByIds(ids.slice(0, 50))).map(toChatAuthor);
}
