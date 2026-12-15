"use server";

import { revalidatePath } from "next/cache";
import { communitiesOnForSession } from "@/lib/communities/access";
import { getCommunityBySlug, joinCommunity, leaveCommunity } from "@/lib/db/communities";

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
