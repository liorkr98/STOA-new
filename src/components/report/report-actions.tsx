"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Bookmark, Heart } from "lucide-react";
import { toast } from "sonner";
import { toggleLike, toggleSave } from "@/app/actions/social";
import { cn } from "@/lib/design/cn";
import { buttonClass } from "@/components/ui/button";
import { Swap } from "@/components/motion/swap";
import { RollingNumber } from "@/components/motion/rolling-number";

export function ReportActions({
  reportId,
  initialLikes,
  initialLiked,
  initialSaved,
  isAuthed,
}: {
  reportId: string;
  initialLikes: number;
  initialLiked: boolean;
  initialSaved: boolean;
  isAuthed: boolean;
}) {
  const router = useRouter();
  const [liked, setLiked] = useState(initialLiked);
  const [likes, setLikes] = useState(initialLikes);
  const [saved, setSaved] = useState(initialSaved);
  const [, start] = useTransition();

  function onLike() {
    if (!isAuthed) return router.push("/sign-in");
    const prevLiked = liked;
    const prevLikes = likes;
    setLiked(!prevLiked);
    setLikes(prevLikes + (prevLiked ? -1 : 1));
    start(async () => {
      try {
        const res = await toggleLike(reportId);
        setLiked(res.liked);
        setLikes(prevLikes + (res.liked ? 1 : -1));
      } catch {
        setLiked(prevLiked);
        setLikes(prevLikes);
        toast.error("Could not update like. Try again.");
      }
    });
  }

  function onSave() {
    if (!isAuthed) return router.push("/sign-in");
    const prevSaved = saved;
    setSaved(!prevSaved);
    start(async () => {
      try {
        const res = await toggleSave(reportId);
        setSaved(res.saved);
      } catch {
        setSaved(prevSaved);
        toast.error("Could not update save. Try again.");
      }
    });
  }

  return (
    <div className="flex items-center gap-1.5">
      <button
        onClick={onLike}
        type="button"
        aria-label={liked ? "Unlike" : "Like"}
        aria-pressed={liked}
        className={buttonClass("ghost", "sm", cn("gap-1.5", liked ? "text-text" : "text-text-mute hover:text-text"))}
      >
        <Swap value={liked} kind="pop" play={liked}>
          <Heart size={15} className={liked ? "fill-current" : undefined} />
        </Swap>
        <RollingNumber value={likes} className="num" />
      </button>
      <button
        onClick={onSave}
        type="button"
        aria-label={saved ? "Unsave" : "Save"}
        aria-pressed={saved}
        className={buttonClass("ghost", "sm", saved ? "text-text" : "text-text-mute hover:text-text")}
      >
        <Swap value={saved} kind="icon">
          <Bookmark size={15} className={saved ? "fill-current" : undefined} />
        </Swap>
      </button>
    </div>
  );
}
