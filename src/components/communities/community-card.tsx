import Link from "next/link";
import { UsersRound } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Chip } from "@/components/ui/chip";
import { cardClass } from "@/components/ui/card";
import { cn } from "@/lib/design/cn";
import type { Community } from "@/lib/db/communities";
import type { Profile } from "@/lib/types";

export function memberCountLabel(n: number): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? "member" : "members"}`;
}

/** One community in a list: the creator's face, the name, the creator's own tags. */
export function CommunityCard({
  community,
  owner,
  joined,
}: {
  community: Community;
  owner: Profile | null;
  joined?: boolean;
}) {
  const ownerName = owner?.display_name ?? "Creator";
  return (
    <Link
      href={`/communities/${community.slug}`}
      className={cn(cardClass, "focus-ring flex flex-col gap-3 p-5 transition-colors hover:border-border-strong")}
    >
      <div className="flex items-center gap-3">
        <Avatar src={owner?.avatar_url} name={ownerName} size="md" />
        <div className="min-w-0 flex-1">
          <p className="t-title truncate">{community.name}</p>
          <p className="t-meta truncate">by {ownerName}</p>
        </div>
        {community.founding && <Chip className="border-border-strong text-text">Founding</Chip>}
      </div>
      {community.about && <p className="line-clamp-2 text-body text-text-mute">{community.about}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-1.5">
        <span className="t-meta mr-1 inline-flex items-center gap-1">
          <UsersRound size={14} aria-hidden />
          {memberCountLabel(community.member_count)}
        </span>
        {joined && <Chip>Joined</Chip>}
        {community.tags.slice(0, 3).map((t) => (
          <Chip key={t}>{t}</Chip>
        ))}
      </div>
    </Link>
  );
}
