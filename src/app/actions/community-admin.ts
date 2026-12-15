"use server";

import { revalidatePath } from "next/cache";
import { communitiesOnForSession } from "@/lib/communities/access";
import { cleanTags, RESERVED_SLUGS, SLUG_PATTERN, slugFromName } from "@/lib/communities/slug";
import { TICKER_PATTERN } from "@/lib/communities/chat";
import {
  addChannel,
  getCommunityBySlug,
  moderateMessage,
  muteMember,
  openCommunity,
  pinMessage,
  postMessage,
  removeMember,
  reportMessage,
  saveOwnRules,
  saveToBestOf,
  setMemberRole,
  updateChannel,
  updateCommunity,
  type ChannelKind,
  type CommunityMessage,
  type JoinPolicy,
  type ModerationAction,
} from "@/lib/db/communities";
import { createPoll, deletePoll } from "@/lib/db/polls";

type Done = { ok: true } | { ok: false; error: string };

async function gate(): Promise<string | null> {
  return (await communitiesOnForSession()) ? null : "Communities is not available.";
}

function friendly(raw: string | undefined): string {
  if (!raw) return "That didn't work. Try again.";
  if (raw.includes("communities_slug_key") || raw.includes("duplicate key value") && raw.includes("slug")) return "That address is taken. Try another.";
  if (raw.includes("communities_owner_id_key")) return "You already have a community.";
  if (raw.includes("followers")) return "Opening a community needs 100 followers on Stoa.";
  if (raw.includes("unlock") || raw.includes("members")) return "Your community hasn't unlocked that yet.";
  if (raw.includes("not allowed")) return "You can't do that here.";
  if (raw.includes("one_per_kind") || raw.includes("one_per_ticker")) return "That channel already exists.";
  return "That didn't work. Try again.";
}

function refresh(slug: string) {
  revalidatePath(`/communities/${slug}`);
  revalidatePath(`/communities/${slug}/settings`);
  revalidatePath(`/communities/${slug}/moderation`);
  revalidatePath("/communities");
}

// ---------------------------------------------------------------------------
// Opening and settings (the creator)
// ---------------------------------------------------------------------------

export async function openCommunityAction(input: {
  name: string;
  about: string;
  tags: string[];
  joinPolicy: JoinPolicy;
  rules: { title: string; body: string }[];
}): Promise<{ ok: true; slug: string } | { ok: false; error: string }> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const name = input.name.trim();
  if (name.length < 2 || name.length > 60) return { ok: false, error: "Give it a name of 2 to 60 characters." };
  const base = slugFromName(name);
  const slug = RESERVED_SLUGS.has(base) ? `${base}-community` : base;
  if (!SLUG_PATTERN.test(slug)) return { ok: false, error: "Use letters or numbers in the name." };
  const res = await openCommunity({
    slug,
    name,
    about: input.about.trim().slice(0, 500),
    tags: cleanTags(input.tags),
    joinPolicy: input.joinPolicy,
  });
  if (!res.community) return { ok: false, error: friendly(res.error) };
  const rules = input.rules.filter((r) => r.title.trim().length >= 2);
  if (rules.length) await saveOwnRules(res.community.id, rules.map((r) => ({ title: r.title.trim(), body: r.body.trim() })));
  refresh(slug);
  return { ok: true, slug };
}

export async function updateCommunityAction(
  slug: string,
  patch: { name: string; about: string; tags: string[]; joinPolicy: JoinPolicy; slug: string },
): Promise<{ ok: true; slug: string } | { ok: false; error: string }> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const community = await getCommunityBySlug(slug);
  if (!community) return { ok: false, error: "Community not found." };
  const nextSlug = patch.slug.trim().toLowerCase();
  if (RESERVED_SLUGS.has(nextSlug)) return { ok: false, error: "That address is taken. Try another." };
  if (!SLUG_PATTERN.test(nextSlug)) return { ok: false, error: "The address can use lowercase letters, numbers and hyphens." };
  const res = await updateCommunity(community.id, {
    name: patch.name.trim(),
    about: patch.about.trim().slice(0, 500),
    tags: cleanTags(patch.tags),
    join_policy: patch.joinPolicy,
    slug: nextSlug,
  });
  if (!res.ok) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  refresh(nextSlug);
  return { ok: true, slug: nextSlug };
}

export async function saveRulesAction(slug: string, rules: { title: string; body: string }[]): Promise<Done> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const community = await getCommunityBySlug(slug);
  if (!community) return { ok: false, error: "Community not found." };
  const clean = rules
    .map((r) => ({ title: r.title.trim().slice(0, 120), body: r.body.trim().slice(0, 400) }))
    .filter((r) => r.title.length >= 2);
  const res = await saveOwnRules(community.id, clean);
  if (!res.ok) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  return { ok: true };
}

const CHANNEL_NAMES: Partial<Record<ChannelKind, string>> = {
  announcements: "announcements",
  lounge: "subscriber lounge",
  insights: "insights",
  best_of: "best of",
  live_events: "live events",
};

export async function addChannelAction(
  slug: string,
  input: { kind: ChannelKind; ticker?: string; name?: string },
): Promise<Done> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const community = await getCommunityBySlug(slug);
  if (!community) return { ok: false, error: "Community not found." };
  let name = CHANNEL_NAMES[input.kind] ?? input.name?.trim() ?? "";
  let ticker: string | null = null;
  if (input.kind === "ticker") {
    ticker = (input.ticker ?? "").trim().replace(/^\$/, "").toUpperCase();
    if (!TICKER_PATTERN.test(ticker)) return { ok: false, error: "Enter a ticker, like NVDA." };
    name = ticker;
  }
  if (input.kind === "custom") name = (input.name ?? "").trim().toLowerCase().slice(0, 40);
  if (name.length < 2) return { ok: false, error: "Give the channel a name." };
  const res = await addChannel(community.id, { kind: input.kind, name, ticker, position: 10 });
  if (!res.channel) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  return { ok: true };
}

export async function setChannelEnabledAction(slug: string, channelId: string, enabled: boolean): Promise<Done> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const res = await updateChannel(channelId, { enabled });
  if (!res.ok) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Moderation (the creator and moderators; the database checks the role)
// ---------------------------------------------------------------------------

export async function moderateAction(slug: string, messageId: string, action: ModerationAction): Promise<Done> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const res = await moderateMessage(messageId, action);
  if (!res.ok) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  return { ok: true };
}

export async function pinAction(slug: string, messageId: string, on: boolean): Promise<Done> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const res = await pinMessage(messageId, on);
  if (!res.ok) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  return { ok: true };
}

export async function bestOfAction(slug: string, messageId: string, on: boolean, topic?: string): Promise<Done> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const res = await saveToBestOf(messageId, on, topic?.trim() || null);
  if (!res.ok) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  return { ok: true };
}

export async function muteAction(slug: string, communityId: string, userId: string, hours: number): Promise<Done> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const res = await muteMember(communityId, userId, Math.max(0, Math.min(720, Math.round(hours))));
  if (!res.ok) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  return { ok: true };
}

export async function removeMemberAction(slug: string, communityId: string, userId: string): Promise<Done> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const res = await removeMember(communityId, userId);
  if (!res.ok) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  return { ok: true };
}

export async function setRoleAction(slug: string, communityId: string, userId: string, role: "mod" | "member"): Promise<Done> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const res = await setMemberRole(communityId, userId, role);
  if (!res.ok) return { ok: false, error: friendly(res.error) };
  refresh(slug);
  return { ok: true };
}

/** Any member: report a message to the community's moderators, or to Stoa. */
export async function reportAction(input: {
  messageId: string;
  communityId: string;
  sentTo: "community" | "stoa";
  reason?: string;
}): Promise<Done> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const res = await reportMessage({ ...input, reason: input.reason?.trim().slice(0, 300) });
  if (!res.ok) {
    if (res.error?.includes("duplicate key")) return { ok: true };
    return { ok: false, error: friendly(res.error) };
  }
  return { ok: true };
}

/** The creator or a moderator, from 500 members: a poll, posted to the channel. */
export async function postPollAction(input: {
  communityId: string;
  channelId: string;
  question: string;
  options: string[];
}): Promise<{ ok: true; message: CommunityMessage } | { ok: false; error: string }> {
  const off = await gate();
  if (off) return { ok: false, error: off };
  const question = input.question.trim().slice(0, 200);
  const options = input.options.map((o) => o.trim().slice(0, 80)).filter(Boolean).slice(0, 4);
  if (!question) return { ok: false, error: "Ask a question." };
  if (options.length < 2) return { ok: false, error: "Give at least two options." };
  const pollId = await createPoll({ question, kind: "choice", options });
  if (!pollId) return { ok: false, error: "The poll didn't save. Try again." };
  const res = await postMessage({
    communityId: input.communityId,
    channelId: input.channelId,
    body: "",
    attach: { kind: "poll", pollId },
  });
  if (!res.message) await deletePoll(pollId);
  if (!res.message) return { ok: false, error: res.error?.includes("polls") ? "Polls open at 500 members, for the creator and moderators." : friendly(res.error) };
  return { ok: true, message: res.message };
}
