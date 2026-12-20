import { Play } from "lucide-react";
import { cn } from "@/lib/design/cn";

/** The play control on a picture: a white disc, the only thing drawn on it. */
export function PlayDisc({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("today-play", className)}>
      <Play size={18} fill="currentColor" strokeWidth={0} className="ml-0.5" />
    </span>
  );
}
