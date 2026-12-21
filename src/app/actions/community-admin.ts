"use server";

import { revalidatePath } from "next/cache";
import { communitiesOnForSession } from "@/lib/communities/access";
import { cleanTags, RESERVED_SLUGS, SLUG_PATTERN, slugFromName } from "@/lib/communities/slug";
import {
  getCommunityBySlug,
  moderateMessage,
  muteMember,
  openCommunity,
  removeMember,
  reportMessage,
  saveOwnRules,
  setMemberRole,
  updateCommunity,
  type JoinPolicy,
  type ModerationAction,
} from "@/lib/db/communities";

type Done = { ok: true } | { ok: false; error: string };

async function gate(): Promise<string | null> {
  return (await communitiesOnForSession()) ? null : "Boardrooms are not available.";
}

function friendly(raw: string | undefined): string {
  if (!raw) return "That didn't work. Try again.";
  if (raw.includes("communities_slug_key") || raw.includes("duplicate key value") && raw.includes("slug")) return "That address is taken. Try another.";
  if (raw.includes("communities_owner_id_key")) return "You already have a Boardroom.";
  if (raw.includes("followers")) return "Opening a Boardroom needs 100 followers on Stoa.";
  if (raw.includes("not allowed")) return "You can't do that here.";
  return "That didn't work. Try again.";
}

function refresh(slug: string) {
  revalidatePath(`/boardrooms/${slug}`);
  revalidatePath(`/boardrooms/${slug}/settings`);
  revalidatePath(`/boardrooms/${slug}/moderation`);
  revalidatePath("/boardrooms");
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
  if (!community) return { ok: false, error: "Boardroom not found." };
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
  if (!community) return { ok: false, error: "Boardroom not found." };
  const clean = rules
    .map((r) => ({ title: r.title.trim().slice(0, 120), body: r.body.trim().slice(0, 400) }))
    .filter((r) => r.title.length >= 2);
  const res = await saveOwnRules(community.id, clean);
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
