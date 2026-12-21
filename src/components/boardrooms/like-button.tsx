"use client";

import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { cn } from "@/lib/design/cn";
import { likeAction } from "@/app/actions/boardrooms";

/** A quiet like: ink, no burst. Members only; others see the count. */
export function LikeButton({ messageId, initialLiked, initialCount, canLike }: { messageId: string; initialLiked: boolean; initialCount: number; canLike: boolean }) {
  const [liked, setLiked] = useState(initialLiked);
  const [count, setCount] = useState(initialCount);
  const [pending, start] = useTransition();

  if (!canLike) {
    return count > 0 ? (
      <span className="inline-flex items-center gap-1.5 text-ticker text-text-mute">
        <Heart size={15} aria-hidden />
        <span className="num">{count.toLocaleString("en-US")}</span>
        <span className="sr-only">likes</span>
      </span>
    ) : null;
  }

  function toggle() {
    const next = !liked;
    setLiked(next);
    setCount((c) => c + (next ? 1 : -1));
    start(async () => {
      const res = await likeAction(messageId, next);
      if (!res.ok) {
        setLiked(!next);
        setCount((c) => c + (next ? -1 : 1));
      }
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={liked}
      className="tap-target focus-ring inline-flex items-center gap-1.5 rounded-button text-ticker text-text-mute hover:text-text"
    >
      <Heart size={15} aria-hidden className={cn("transition-transform duration-[var(--dur-1)]", liked && "scale-110 fill-current text-text")} />
      <span className="num">{count > 0 ? count.toLocaleString("en-US") : "Like"}</span>
      {count > 0 && <span className="sr-only">{liked ? "Unlike" : "Like"}</span>}
    </button>
  );
}
