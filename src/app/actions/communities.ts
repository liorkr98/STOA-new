"use server";

import { revalidatePath } from "next/cache";
import { communitiesOnForSession } from "@/lib/communities/access";
import {
  getCommunityBySlug,
  joinCommunity,
  leaveCommunity,
  listMessages,
  postMessage,
  type CommunityMessage,
  type MessageAttachment,
} from "@/lib/db/communities";
import { getProfilesByIds } from "@/lib/db/profiles";
import { listPollsByIds, type Poll } from "@/lib/db/polls";
import { toChatAuthor, type ChatAuthor } from "@/lib/communities/authors";

export type JoinResult = { ok: true } | { ok: false; reason: "signed_out" | "subscribers" | "removed" | "unavailable" };

function reasonOf(error: string | undefined): Exclude<JoinResult, { ok: true }>["reason"] {
  if (error === "signed_out") return "signed_out";
  if (error?.includes("subscribers only")) return "subscribers";
  if (error?.includes("duplicate key")) return "removed";
  return "unavailable";
}

/** Joins after the reader accepted Stoa's rules and the creator's. */
export async function joinCommunityAction(slug: string, acceptedRules: boolean): Promise<JoinResult> {
  if (!acceptedRules || !(await communitiesOnForSession())) return { ok: false, reason: "unavailable" };
  const community = await getCommunityBySlug(slug);
  if (!community || community.archived_at) return { ok: false, reason: "unavailable" };
  const res = await joinCommunity(community.id);
  if (!res.ok) return { ok: false, reason: reasonOf(res.error) };
  revalidatePath(`/communities/${slug}`);
  revalidatePath("/communities");
  return { ok: true };
}

export async function leaveCommunityAction(slug: string): Promise<{ ok: boolean }> {
  if (!(await communitiesOnForSession())) return { ok: false };
  const community = await getCommunityBySlug(slug);
  if (!community) return { ok: false };
  const res = await leaveCommunity(community.id);
  revalidatePath(`/communities/${slug}`);
  revalidatePath("/communities");
  return { ok: res.ok };
}

export type PostResult =
  | { ok: true; message: CommunityMessage }
  | { ok: false; error: string };

function postError(raw: string | undefined): string {
  if (!raw) return "That didn't send. Try again.";
  if (raw.includes("muted")) return "You are muted in this community for now.";
  if (raw.includes("only the creator")) return "Only the creator posts in this channel.";
  if (raw.includes("join the community")) return "Join the community to post.";
  if (raw.includes("lounge")) return "The lounge is for subscribers.";
  if (raw.includes("polls")) return "Polls open at 500 members, for the creator and moderators.";
  if (raw.includes("channel is closed")) return "This channel is closed.";
  return "That didn't send. Try again.";
}

export async function postMessageAction(input: {
  communityId: string;
  channelId: string;
  body: string;
  attach?: MessageAttachment | null;
}): Promise<PostResult> {
  if (!(await communitiesOnForSession())) return { ok: false, error: "Communities is not available." };
  const body = input.body.trim().slice(0, 4000);
  if (!body && !input.attach) return { ok: false, error: "Write something first." };
  const res = await postMessage({ ...input, body });
  if (!res.message) return { ok: false, error: postError(res.error) };
  return { ok: true, message: res.message };
}

export async function olderMessagesAction(channelId: string, before: string): Promise<CommunityMessage[]> {
  if (!(await communitiesOnForSession())) return [];
  return listMessages(channelId, { before, limit: 50 });
}

/** Names and faces for authors the chat has not seen yet (live messages). */
export async function chatAuthorsAction(ids: string[]): Promise<ChatAuthor[]> {
  if (!(await communitiesOnForSession()) || ids.length === 0) return [];
  return (await getProfilesByIds(ids.slice(0, 50))).map(toChatAuthor);
}

/** Polls attached to live messages the chat has not loaded yet. */
export async function chatPollsAction(ids: string[]): Promise<Poll[]> {
  if (!(await communitiesOnForSession()) || ids.length === 0) return [];
  return listPollsByIds(ids.slice(0, 20));
}
