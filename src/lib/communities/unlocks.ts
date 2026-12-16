/**
 * What a community can switch on, and at what size. Opening a community needs
 * Stoa followers; every unlock after that counts the community's own members.
 * Kept in step with `community_unlock_at` in migration 0071. A founding
 * community has everything from day one.
 */
export const OPEN_MIN_FOLLOWERS = 100;

export const UNLOCKS = {
  general: 0,
  guard_bot: 0,
  announcements: 250,
  lounge: 250,
  helper_bots: 250,
  ticker: 500,
  best_of: 500,
  insights: 500,
  polls: 500,
  live_events: 1000,
  custom: 1000,
} as const;

export type CommunityFeature = keyof typeof UNLOCKS;

export interface UnlockState {
  feature: CommunityFeature;
  needs: number;
  unlocked: boolean;
  /** Members still to go; 0 once unlocked. */
  remaining: number;
}

/** A Stoa admin opens without the followers; their community opens as founding (migration 0073). */
export function canOpenCommunity(stoaFollowers: number, isAdmin = false): boolean {
  return isAdmin || stoaFollowers >= OPEN_MIN_FOLLOWERS;
}

export function hasUnlocked(feature: CommunityFeature, memberCount: number, founding: boolean): boolean {
  return founding || memberCount >= UNLOCKS[feature];
}

export function unlockStates(memberCount: number, founding: boolean): UnlockState[] {
  return (Object.keys(UNLOCKS) as CommunityFeature[]).map((feature) => {
    const needs = UNLOCKS[feature];
    const unlocked = hasUnlocked(feature, memberCount, founding);
    return { feature, needs, unlocked, remaining: unlocked ? 0 : needs - memberCount };
  });
}

/** The next size that opens something new, or null when everything is open. */
export function nextUnlock(memberCount: number, founding: boolean): number | null {
  if (founding) return null;
  const ahead = Object.values(UNLOCKS).filter((n) => n > memberCount);
  return ahead.length ? Math.min(...ahead) : null;
}
