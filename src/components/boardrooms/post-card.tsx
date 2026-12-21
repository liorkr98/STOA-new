import Link from "next/link";
import { Lock } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { cardClass } from "@/components/ui/card";
import { cn } from "@/lib/design/cn";
import { sinceLabel } from "@/lib/today/format";
import type { ChatAuthor } from "@/lib/communities/chat";
import type { BoardroomMessage, BoardroomQuestion, MessageCounts } from "@/lib/db/boardrooms";
import type { Poll } from "@/lib/db/polls";
import { Attachment } from "./attachment";
import { LikeButton } from "./like-button";

/** What kind of post this is, in a few words: "Chart post", "Answer", "Members only". */
export function postKindLabel(p: Pick<BoardroomMessage, "attachment" | "question_id" | "members_only">): string {
  const base = p.question_id
    ? "Answer"
    : p.attachment === "chart"
      ? "Chart post"
      : p.attachment === "poll"
        ? "Poll"
        : p.attachment === "post"
          ? "Shared post"
          : p.attachment === "stance"
            ? "Stance post"
            : "Post";
  return p.members_only ? `${base} · members only` : base;
}

export function PersonName({ author, fallback = "Member" }: { author: ChatAuthor | null | undefined; fallback?: string }) {
  const name = author?.name ?? fallback;
  return author?.handle ? (
    <Link href={`/analyst/${author.handle}`} className="focus-ring rounded-button font-semibold text-text hover:underline">
      {name}
    </Link>
  ) : (
    <span className="font-semibold text-text">{name}</span>
  );
}

/**
 * One post in a Boardroom: the creator, what kind of post, the title, the
 * words, its attachment, then likes, replies and the latest two replies.
 */
export function PostCard({
  post,
  creator,
  href,
  counts,
  preview = [],
  authors,
  question,
  questionAuthor,
  poll,
  canLike,
  isAuthed,
  full = false,
}: {
  post: BoardroomMessage;
  creator: ChatAuthor | null;
  href: string;
  counts?: MessageCounts;
  preview?: BoardroomMessage[];
  authors?: Map<string, ChatAuthor>;
  question?: BoardroomQuestion | null;
  questionAuthor?: ChatAuthor | null;
  poll?: Poll | null;
  canLike: boolean;
  isAuthed: boolean;
  full?: boolean;
}) {
  const replies = counts?.replies ?? 0;
  return (
    <article className={cn(cardClass, "p-5 sm:p-6")} aria-label={post.title ?? postKindLabel(post)}>
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-ticker">
        <Avatar src={creator?.avatarUrl} name={creator?.name ?? "Creator"} size={32} />
        <PersonName author={creator} fallback="Creator" />
        <span className="text-text-mute">
          {postKindLabel(post)} · <time dateTime={post.created_at} suppressHydrationWarning>{sinceLabel(post.created_at)}</time>
          {post.edited_at && " · edited"}
        </span>
        {post.members_only && <Lock size={14} aria-label="Members only" className="ml-auto" />}
      </p>

      {question && (
        <blockquote className="mt-4 rounded-inner bg-surface-2 px-4 py-3 text-body">
          <span className="t-meta block">{questionAuthor?.name ?? "A member"} asked</span>
          {question.body}
        </blockquote>
      )}

      {post.title &&
        (full ? (
          <h1 className="t-headline mt-4 [text-wrap:balance]">{post.title}</h1>
        ) : (
          <h2 className="t-title mt-4 [text-wrap:balance]">
            <Link href={href} className="focus-ring rounded-inner hover:underline">
              {post.title}
            </Link>
          </h2>
        ))}
      {post.body && (
        <p className={cn("mt-3 whitespace-pre-line break-words text-body text-text", !full && "line-clamp-6")}>{post.body}</p>
      )}
      <Attachment message={post} poll={poll} isAuthed={isAuthed} />

      {!full && preview.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2.5 border-t border-border pt-3">
          {preview.map((r) => {
            const a = r.author_id ? authors?.get(r.author_id) : null;
            return (
              <li key={r.id} className="flex items-start gap-2.5 text-body">
                <Avatar src={a?.avatarUrl} name={a?.name ?? "Member"} size={24} />
                <p className="min-w-0 line-clamp-2">
                  <span className="font-semibold">{a?.name ?? "Member"}</span>{" "}
                  {r.author_id === post.author_id && <span className="text-ticker text-coral">Creator </span>}
                  {r.body}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-4 flex items-center gap-5">
        <LikeButton messageId={post.id} initialLiked={counts?.liked ?? false} initialCount={counts?.likes ?? 0} canLike={canLike} />
        {!full && (
          <Link href={href} className="focus-ring rounded-button text-ticker font-semibold text-text hover:underline">
            {replies === 0 ? "Reply" : replies === 1 ? "1 reply" : `${replies.toLocaleString("en-US")} replies`}
          </Link>
        )}
      </div>
    </article>
  );
}
