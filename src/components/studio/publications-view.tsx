"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Play, Pencil, Eye, Pin, Loader2, FileText, RotateCcw } from "lucide-react";
import { cn } from "@/lib/design/cn";
import type { Direction } from "@/lib/types";
import { setPinnedProfileReport } from "@/app/actions/profile";
import { PromoteDialog } from "@/components/compose/promote-dialog";
import { ArchiveDialog } from "@/components/studio/archive-dialog";
import { DeleteDialog, DeleteDraftDialog } from "@/components/studio/delete-dialog";
import { EditedFlag } from "@/components/report/edited-flag";
import { restorePublication } from "@/app/actions/reports";
import { toast } from "sonner";
import { ThemeChip, TickerChip, coralPill } from "@/components/ui/chip";
import { Band } from "@/components/ui/band";
import { PageHead } from "@/components/ui/page-head";
import { buttonClass } from "@/components/ui/button";
import { labelCase } from "@/lib/design/label";

export type PubState = "draft" | "scheduled" | "published" | "archived";

export interface Publication {
  id: string;
  href: string;
  editHref: string;
  state: PubState;
  /** Published and allowed to be deleted outright (`deleteBlocker`). */
  deletable: boolean;
  /** Last edited after publication, if it ever was. */
  editedAt?: string | null;
  typeLabel: string;
  tag: string | null;
  tagIsTicker: boolean;
  badge: string;
  title: string;
  /** "3:42" when a ready clip exists; "" when there is no video. */
  duration: string;
  /** Real clip status; null when no video is attached. */
  videoStatus: "processing" | "ready" | "failed" | null;
  dateLabel: string;
  views: string;
  /** Clip plays from the Feed and publication player; null when there is no video. */
  plays: string | null;
  pinned: boolean;
  // draft / scheduled
  stateLine: string | null;
  direction?: Direction | null;
}

const CHIPS: { key: "all" | PubState; label: string }[] = [
  { key: "all", label: "All" },
  { key: "draft", label: "Drafts" },
  { key: "archived", label: "Archived" },
  { key: "scheduled", label: "Scheduled" },
  { key: "published", label: "Published" },
];

/**
 * The row's poster. A ready clip shows its duration; a processing clip shows
 * a quiet spinner and PROCESSING (the video is not playable yet, and says so);
 * no video shows a written-report glyph, not a fake play button.
 */
function Thumb({ duration, videoStatus }: { duration: string; videoStatus: Publication["videoStatus"] }) {
  return (
    <div className="relative h-16 w-11 flex-none overflow-hidden rounded-[8px] border border-border bg-surface-2">
      <div className="absolute inset-0 flex items-center justify-center">
        {videoStatus === "ready" ? (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--paper)_90%,transparent)]">
            <Play size={10} className="ml-0.5 text-[var(--ink)]" fill="currentColor" />
          </span>
        ) : videoStatus === "processing" ? (
          <Loader2 size={14} className="animate-spin text-text-mute" aria-label="Video processing" />
        ) : videoStatus === "failed" ? (
          <span className="num text-ticker text-[var(--error)]">Failed</span>
        ) : (
          <FileText size={14} className="text-text-mute" aria-label="Written publication" />
        )}
      </div>
      {videoStatus === "ready" && duration ? (
        <span className="num absolute bottom-1 right-1 rounded bg-[color-mix(in_srgb,var(--ink)_60%,transparent)] px-1 text-ticker text-[var(--paper)]">
          {duration}
        </span>
      ) : null}
      {videoStatus === "processing" ? (
        <span className="num absolute inset-x-0 bottom-1 text-center text-ticker text-text-mute">Processing</span>
      ) : null}
    </div>
  );
}

function PinAction({ id, pinned }: { id: string; pinned: boolean }) {
  const router = useRouter();
  const [, start] = useTransition();
  return (
    <button
      type="button"
      title="Pin to profile"
      onClick={() => start(async () => { await setPinnedProfileReport(id); router.refresh(); })}
      className={cn("flex items-center gap-1 hover:text-text", pinned ? "text-text" : "text-text-mute")}
    >
      <Pin size={14} fill={pinned ? "currentColor" : "none"} /> Pin
    </button>
  );
}

function RestoreAction({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await restorePublication(id);
          if (!res.ok) {
            toast.error(res.error ?? "Could not restore this publication.");
            return;
          }
          toast.success("Restored. It is public again.");
          router.refresh();
        })
      }
      className="flex items-center gap-1 hover:text-text"
    >
      <RotateCcw size={13} /> {pending ? "Restoring..." : "Restore"}
    </button>
  );
}

export function PublicationsView({ pubs }: { pubs: Publication[] }) {
  const [filter, setFilter] = useState<"all" | PubState>("all");
  const shown = useMemo(
    () => (filter === "all" ? pubs : pubs.filter((p) => p.state === filter)),
    [pubs, filter],
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Publications" sub="Everything you&apos;ve made, and everything still open.">
        <Link href="/studio/compose" className={buttonClass("ink", "md")}>
          New publication
        </Link>
      </PageHead>

      <div className="flex gap-2 overflow-x-auto">
        {CHIPS.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setFilter(c.key)}
            className={cn(
              "num shrink-0 rounded-full border px-4 py-1.5 text-ticker transition-colors",
              filter === c.key
                ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                : "border-border text-text-mute hover:border-border-strong",
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="t-meta">Nothing here yet.</p>
      ) : (
        <Band title="Your publications" accent="publications" block className="band-flush">
        <div className="mt-2 flex flex-col gap-3">
          {shown.map((p) => {
            const draft = p.state === "draft" || p.state === "scheduled";
            return (
              <div
                key={p.id}
                className={cn(
                  "group flex gap-4 rounded-inner bg-surface-2 p-5",
                  draft && "[&>*]:opacity-70",
                )}
              >
                <Thumb duration={p.duration} videoStatus={p.videoStatus} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="num text-ticker text-text-mute">{labelCase(p.typeLabel)}</span>
                    {p.tag && (p.tagIsTicker ? <TickerChip ticker={p.tag} /> : <ThemeChip label={p.tag} />)}
                    {p.badge ? (
                      <span className="num text-ticker text-text-mute">{labelCase(p.badge)}</span>
                    ) : null}
                    {p.editedAt ? <EditedFlag editedAt={p.editedAt} /> : null}
                    {p.state === "archived" && (
                      <span className="num rounded-chip bg-[var(--ink)] px-1.5 py-0.5 text-ticker text-[var(--paper)]">
                        Archived
                      </span>
                    )}
                    {p.pinned && (
                      <span className="num text-ticker text-text">· Pinned to profile</span>
                    )}
                  </div>
                  <h3
                    className={cn(
                      "mt-2 font-display text-title font-semibold leading-snug tracking-tight md:text-title",
                      p.state === "archived" && "text-text-mute",
                    )}
                  >
                    <Link href={draft ? p.editHref : p.href}>{p.title}</Link>
                  </h3>

                  {p.stateLine && (
                    <p className="num mt-2 text-ticker text-text-mute">
                      {p.stateLine}
                    </p>
                  )}

                  {/* Hover actions */}
                  {/* Visible on touch screens, where there is no hover to
                      reveal them, and wrapping so six actions fit a phone. */}
                  <div className="num mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-ticker text-text-mute transition-opacity md:opacity-0 md:group-focus-within:opacity-100 md:group-hover:opacity-100">
                    {/* Editing is no longer draft-only. A live publication can
                        be corrected, and the marker on it discloses that it
                        was. */}
                    <Link href={p.editHref} className="flex items-center gap-1 hover:text-text">
                      <Pencil size={13} /> Edit
                    </Link>
                    <Link href={p.href} className="flex items-center gap-1 hover:text-text"><Eye size={13} /> View</Link>
                    {p.state !== "archived" && <PinAction id={p.id} pinned={p.pinned} />}
                    {/* Promote puts a publication in front of more readers,
                        so it has nothing to do until the piece is out. */}
                    {p.state !== "archived" && !draft && <PromoteDialog title={p.title} />}
                    {p.state === "archived" ? (
                      <RestoreAction id={p.id} />
                    ) : (
                      !draft && <ArchiveDialog id={p.id} title={p.title} />
                    )}
                    {/* Delete is offered only where it is allowed. A draft was
                        never published, so it deletes outright after a plain
                        question. A published piece with a stance, or one
                        anyone has bought, can be archived and nothing else,
                        so the option is absent rather than present and
                        refused. */}
                    {draft ? (
                      <DeleteDraftDialog id={p.id} title={p.title} />
                    ) : (
                      p.deletable && <DeleteDialog id={p.id} title={p.title} />
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Link href={draft ? p.editHref : p.href} className={coralPill}>
                    {draft ? "Continue" : "View"}
                  </Link>
                  <div className="num mt-1 hidden text-right text-ticker text-text-mute md:block">{p.dateLabel}</div>
                  <div className="num mt-1 hidden flex-col items-end gap-0.5 text-ticker md:flex">
                    {p.plays != null ? (
                      <span className="text-text-mute">
                        {p.plays} <span className="text-text-mute">plays</span>
                      </span>
                    ) : null}
                    <span className="text-text-mute">
                      {p.views} <span className="text-text-mute">page views</span>
                    </span>
                  </div>
                </div>

              </div>
            );
          })}
        </div>
        </Band>
      )}
    </div>
  );
}
