"use client";

import Link from "next/link";
import { cn } from "@/lib/design/cn";
import { ComposeHeader } from "@/components/compose/compose-header";
import { publicationTypesFor, type PublicationType, type PublicationTypeDef } from "@/lib/compose/modes";
import { TypeSketch } from "@/components/compose/type-sketches";
import type { DraftSummary } from "@/lib/compose/drafts";
import { DeleteDraftDialog } from "@/components/studio/delete-dialog";
import { PageHead } from "@/components/ui/page-head";
import { Band } from "@/components/ui/band";
import { coralPill } from "@/components/ui/chip";
import { labelCase } from "@/lib/design/label";

/**
 * The first screen of Compose: what are you publishing?
 *
 * In the Today and Markets line (FRONTEND.md 6.2): each type is a block with
 * the coral top edge, its name, how long it can be, a small picture of how it
 * sits on Today, and one coral Start pill. Under them the drafts, as grey-well
 * tiles with one coral Resume each. No explanations: every type can be free or
 * premium, so nothing here says who sees what.
 */

export interface PickerDraft extends DraftSummary {
  /** "2 days ago", computed where the clock is read, never during render. */
  editedLabel: string;
}

function typeHref(key: PublicationType): string {
  return `/studio/compose?type=${key}`;
}

function TypeCard({ def }: { def: PublicationTypeDef }) {
  return (
    <article className="band-block flex flex-col gap-4 md:!px-5 md:!pb-5 md:!pt-5">
      <div>
        <h2 className="font-display text-headline font-semibold leading-tight tracking-tight text-text">
          {def.label}
        </h2>
        <p className="mt-1 text-ticker text-text-mute">{def.limit}</p>
      </div>
      <div className="flex min-h-[14.5rem] flex-1 items-center justify-center rounded-inner bg-surface-2 p-4">
        <TypeSketch type={def.key} />
      </div>
      <Link href={typeHref(def.key)} className={cn(coralPill, "self-start px-4 py-2 text-body")}>
        Start a {def.label.toLowerCase()}
      </Link>
    </article>
  );
}

/** The phone's row: the sketch, the name, the limit and Start, all one tap. */
function TypeRow({ def }: { def: PublicationTypeDef }) {
  return (
    <li className="band-block flex items-center gap-3 !p-3.5">
      <TypeSketch type={def.key} small />
      <span className="min-w-0 flex-1">
        <span className="block text-ticker text-text-mute">{def.limit}</span>
        <span className="block font-display text-title font-semibold leading-tight tracking-tight text-text">
          {def.label}
        </span>
      </span>
      <Link href={typeHref(def.key)} className={coralPill}>
        Start
      </Link>
    </li>
  );
}

function DraftTile({ d }: { d: PickerDraft }) {
  const meta = [labelCase(d.typeLabel), d.ticker].filter(Boolean).join(" · ");
  return (
    <li className="flex flex-col gap-2.5 rounded-inner bg-surface-2 p-4">
      <div className="flex items-baseline justify-between gap-2 text-ticker text-text-mute">
        <span className="num truncate">{meta}</span>
        <span className="shrink-0">{d.editedLabel}</span>
      </div>
      <p
        className={cn(
          "user-copy line-clamp-2 text-body font-semibold leading-snug",
          d.untitled ? "text-text-mute" : "text-text",
        )}
      >
        {d.title}
      </p>
      <div className="h-[3px] w-full overflow-hidden rounded-full bg-border" aria-hidden>
        <div className="h-full bg-[var(--ink)]" style={{ width: `${d.percent}%` }} />
      </div>
      <div className="mt-auto flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-ticker text-text-mute">{d.next}</span>
        <span className="flex shrink-0 items-center gap-2">
          {/* Delete stays on the tile: a draft that should not have been kept
              is one press away from going, not a trip to Studio. */}
          <span className="text-ticker text-text-mute">
            <DeleteDraftDialog id={d.id} title={d.title} />
          </span>
          <Link href={d.href} className={coralPill}>
            Resume
          </Link>
        </span>
      </div>
    </li>
  );
}

export function ComposePicker({ drafts, callsReady = false }: { drafts: PickerDraft[]; callsReady?: boolean }) {
  const types = publicationTypesFor(callsReady);
  return (
    <div className="flex min-h-full flex-col">
      <ComposeHeader>
        <span className="hidden text-ticker text-text-mute md:inline">Nothing to save yet</span>
      </ComposeHeader>

      <div className="mx-auto flex w-full max-w-[var(--w-standard)] flex-col gap-6 px-4 py-6 md:px-8 md:py-10">
        <PageHead
          title={
            <>
              What are you <span className="text-coral">publishing</span> today?
            </>
          }
        />

        <div className={cn("hidden gap-4 md:grid", types.length > 3 ? "md:grid-cols-2 xl:grid-cols-4" : "md:grid-cols-3")}>
          {types.map((def) => (
            <TypeCard key={def.key} def={def} />
          ))}
        </div>
        <ul className="flex flex-col gap-2.5 md:hidden">
          {types.map((def) => (
            <TypeRow key={def.key} def={def} />
          ))}
        </ul>

        {drafts.length > 0 ? (
          <Band
            block
            className="band-flush"
            title="Pick up where you left off"
            accent="left off"
            controls={
              <Link href="/studio" className="focus-ring text-ticker text-text-mute underline-offset-2 hover:underline">
                All drafts
              </Link>
            }
          >
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {drafts.map((d) => (
                <DraftTile key={d.id} d={d} />
              ))}
            </ul>
          </Band>
        ) : null}
      </div>
    </div>
  );
}
