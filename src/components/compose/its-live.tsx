"use client";

import Link from "next/link";
import { toast } from "sonner";
import { buttonClass } from "@/components/ui/button";
import { Accented } from "@/components/ui/band";
import { TodayPreview } from "@/components/compose/today-preview";

type PreviewProps = Parameters<typeof TodayPreview>[0];

/**
 * The screen a creator lands on after Publish: the piece as it now sits on
 * Today, and three ways on (share it, open it, write another). A video that
 * is still processing says so in one line.
 */
export function ItsLive({
  reportId,
  preview,
  videoProcessing = false,
}: {
  reportId: string;
  preview: Omit<PreviewProps, "title" | "accent" | "className">;
  videoProcessing?: boolean;
}) {
  const href = `/report/${reportId}`;

  async function share() {
    const url = `${window.location.origin}${href}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: preview.headline, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Link copied.");
    } catch {
      // The share sheet was closed, or the clipboard refused: nothing to undo.
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[34rem] flex-col gap-5 px-4 py-10 md:py-16">
      <h1 className="font-display text-display font-semibold tracking-tight">
        <Accented text="It's live" word="live" />
      </h1>
      <TodayPreview {...preview} title="On Today now" accent="Today" />
      {videoProcessing ? (
        <p className="text-ticker text-text-mute" role="status">
          Your video is processing. It appears on the piece when it is ready.
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void share()} className={buttonClass("coral", "md")}>
          Share
        </button>
        <Link href={href} className={buttonClass("ink", "md")}>
          Open it
        </Link>
        <Link
          href="/studio/compose"
          className="focus-ring ml-auto rounded text-body text-text-mute underline-offset-4 hover:text-text hover:underline"
        >
          Write another
        </Link>
      </div>
    </div>
  );
}
