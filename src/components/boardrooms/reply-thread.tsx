"use client";

import { useState } from "react";
import { Clock } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { sinceLabel } from "@/lib/today/format";
import { replyAction } from "@/app/actions/boardrooms";
import type { ChatAuthor } from "@/lib/communities/chat";
import type { BoardroomMessage, MessageCounts } from "@/lib/db/boardrooms";
import { Attachment } from "./attachment";
import { LikeButton } from "./like-button";
import { MessageBox } from "./message-box";
import { ReportButton } from "./report-button";

/** The replies under one post, oldest first, and the box to add one. */
export function ReplyThread({
  slug,
  postId,
  creatorId,
  initialReplies,
  initialAuthors,
  counts,
  me,
  canReply,
  blockedReason,
}: {
  slug: string;
  postId: string;
  creatorId: string;
  initialReplies: BoardroomMessage[];
  initialAuthors: ChatAuthor[];
  counts: Record<string, MessageCounts>;
  me: ChatAuthor | null;
  canReply: boolean;
  blockedReason: string | null;
}) {
  const [replies, setReplies] = useState(initialReplies);
  const authors = new Map(initialAuthors.map((a) => [a.id, a]));
  if (me) authors.set(me.id, me);

  return (
    <section aria-label="Replies" className="mt-8">
      <h2 className="t-title">{replies.length === 0 ? "No replies yet" : replies.length === 1 ? "1 reply" : `${replies.length} replies`}</h2>
      <ol className="mt-4 flex flex-col gap-5">
        {replies.map((r) => {
          const a = r.author_id ? authors.get(r.author_id) : null;
          const isCreator = r.author_id === creatorId;
          return (
            <li key={r.id} id={`r-${r.id}`} className="flex gap-3">
              <Avatar src={a?.avatarUrl} name={a?.name ?? "Member"} size={isCreator ? 36 : 32} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 text-ticker">
                  <span className="font-semibold">{a?.name ?? "Member"}</span>
                  {isCreator && <span className="font-semibold text-coral">Creator</span>}
                  <time dateTime={r.created_at} className="text-text-mute" suppressHydrationWarning>
                    {sinceLabel(r.created_at)}
                  </time>
                  {r.edited_at && <span className="text-text-mute">edited</span>}
                  {r.held_at && (
                    <span className="inline-flex items-center gap-1 text-text-mute">
                      <Clock size={12} aria-hidden />
                      Waiting for a moderator
                    </span>
                  )}
                </p>
                {r.hidden_at ? (
                  <p className="mt-0.5 text-body italic text-text-mute">Hidden by a moderator</p>
                ) : (
                  <>
                    {r.body && <p className="mt-0.5 whitespace-pre-line break-words text-body">{r.body}</p>}
                    <Attachment message={r} />
                  </>
                )}
                <div className="mt-1.5 flex items-center gap-4">
                  <LikeButton messageId={r.id} initialLiked={counts[r.id]?.liked ?? false} initialCount={counts[r.id]?.likes ?? 0} canLike={canReply} />
                  {me && r.author_id !== me.id && !r.hidden_at && <ReportButton messageId={r.id} communityId={r.community_id} />}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="sticky bottom-[calc(var(--tab-h)+8px)] mt-6 rounded-panel border border-border bg-paper p-3 md:bottom-4">
        {canReply ? (
          <MessageBox
            placeholder="Reply to this post"
            label="Your reply"
            send={(body, attach) => replyAction({ slug, postId, body, attach })}
            onSent={(m) => setReplies((list) => [...list, m])}
          />
        ) : (
          <p className="t-meta">{blockedReason}</p>
        )}
      </div>
    </section>
  );
}
