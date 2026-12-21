import Link from "next/link";
import { Lock } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { cardClass } from "@/components/ui/card";
import { cn } from "@/lib/design/cn";
import { sinceLabel } from "@/lib/today/format";
import type { ChatAuthor } from "@/lib/communities/chat";
import type { LockedPost } from "@/lib/db/boardrooms";

/** A members-only post for someone who does not subscribe: the title, never the words. */
export function LockedCard({ post, creator, subscribeHref }: { post: LockedPost; creator: ChatAuthor | null; subscribeHref: string }) {
  return (
    <article className={cn(cardClass, "p-5 sm:p-6")} aria-label={`${post.title ?? "Members-only post"}, members only`}>
      <p className="flex items-center gap-2 text-ticker">
        <Avatar src={creator?.avatarUrl} name={creator?.name ?? "Creator"} size={32} />
        <span className="font-semibold">{creator?.name ?? "Creator"}</span>
        <span className="text-text-mute">
          Members only · <time dateTime={post.created_at} suppressHydrationWarning>{sinceLabel(post.created_at)}</time>
        </span>
        <Lock size={14} aria-hidden className="ml-auto" />
      </p>
      <h2 className="t-title mt-4 [text-wrap:balance]">{post.title ?? "A post for members"}</h2>
      <div aria-hidden className="mt-3 flex flex-col gap-2 blur-[5px]">
        <span className="h-3 w-[94%] rounded-full bg-border" />
        <span className="h-3 w-[82%] rounded-full bg-border" />
        <span className="h-3 w-[64%] rounded-full bg-border" />
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Link href={subscribeHref} className={buttonClass("coral", "sm")}>
          Subscribe to read
        </Link>
        <span className="t-meta">Plus the replies under it and every members-only live night</span>
      </div>
    </article>
  );
}
