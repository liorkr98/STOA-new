import "server-only";
import { cache } from "react";
import { communitiesFlag, communitiesOpenTo } from "@/lib/flags/communities";
import { getVerifiedSessionEmail } from "@/lib/db/auth";

/**
 * Whether Communities exists for this request's reader. The allowlist needs
 * the verified email; "on" and "off" need no Auth round trip.
 */
export const communitiesOnForSession = cache(async (): Promise<boolean> => {
  const flag = communitiesFlag();
  if (flag.state !== "allowlist") return flag.state === "on";
  return communitiesOpenTo(await getVerifiedSessionEmail(), flag);
});
