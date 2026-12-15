import "server-only";

/**
 * FEATURE_COMMUNITIES: the one switch for Communities. Off until migration
 * 0071 is applied; while off, Explore stays where it is and no community
 * route renders. Same values as the Interest Cart flag:
 *
 *   off (or unset, or anything unrecognised)  nothing of Communities mounts
 *   allowlist:a@x.com,b@y.com                 on for those signed-in accounts
 *   on                                        on for everyone
 */
export type CommunitiesFlag =
  | { state: "off" }
  | { state: "allowlist"; emails: string[] }
  | { state: "on" };

export function parseCommunitiesFlag(raw: string | undefined | null): CommunitiesFlag {
  const value = (raw ?? "").trim();
  if (value.toLowerCase() === "on") return { state: "on" };
  const list = /^allowlist:(.+)$/i.exec(value);
  if (list) {
    const emails = list[1]
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter((e) => e.includes("@"));
    if (emails.length > 0) return { state: "allowlist", emails };
  }
  return { state: "off" };
}

export function communitiesFlag(): CommunitiesFlag {
  return parseCommunitiesFlag(process.env.FEATURE_COMMUNITIES);
}

/** Whether Communities exists for this reader. `email` is null when signed out. */
export function communitiesOpenTo(email: string | null, flag: CommunitiesFlag = communitiesFlag()): boolean {
  if (flag.state === "on") return true;
  if (flag.state === "allowlist") return Boolean(email) && flag.emails.includes(email!.trim().toLowerCase());
  return false;
}
