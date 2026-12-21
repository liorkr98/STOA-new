"use client";

import { cn } from "@/lib/design/cn";
import type { FeatureDef, FeatureKey } from "@/lib/compose/steps";
import { Band } from "@/components/ui/band";
import { coralPill } from "@/components/ui/chip";

/**
 * The features menu, on the publish screen and nowhere else.
 *
 * What a publication may add on top of its spine is a block of grey-well
 * tiles nobody has to walk past: each tile is the feature's name, its state
 * ("NVDA · Long", "3 cards", "Not added") and one coral pill (Add or Edit)
 * that goes into the feature's editor; Done brings the creator back here.
 * The one sentence a tile may carry is a refusal: a feature opened and left
 * half done says what is missing, in the error colour.
 */

export interface FeatureRow {
  def: FeatureDef;
  /**
   * What has been added, in a few words ("NVDA · long", "3 cards",
   * "1,840 words"), or null when nothing has.
   */
  added: string | null;
  /** The feature was opened and left half done; the reason, in words. */
  halfDone: string | null;
  /** The tile cannot be opened (no stance on a live publication). */
  locked?: boolean;
}

export function FeaturesMenu({
  typeNoun,
  rows,
  onOpen,
}: {
  /** "thesis", for the heading. */
  typeNoun: string;
  rows: FeatureRow[];
  onOpen: (key: FeatureKey) => void;
}) {
  return (
    <Band block className="band-flush" title={`Add to this ${typeNoun}`} accent={typeNoun}>
      <ul className={cn("grid grid-cols-2 gap-3", rows.length >= 3 && "lg:grid-cols-3", rows.length >= 4 && "xl:grid-cols-4")}>
        {rows.map((row) => (
          <li key={row.def.key} className="flex flex-col gap-2 rounded-inner bg-surface-2 p-3.5">
            <span className="text-ticker text-text-mute">{row.def.label}</span>
            <span
              className={cn(
                "num text-body font-semibold",
                row.halfDone ? "text-[var(--error)]" : row.added ? "text-text" : "text-text-mute",
              )}
            >
              {row.halfDone ? "Half done" : (row.added ?? "Not added")}
            </span>
            {row.halfDone ? (
              <span className="text-ticker leading-snug text-[var(--error)]">{row.halfDone}</span>
            ) : null}
            {row.locked ? null : (
              <button
                type="button"
                onClick={() => onOpen(row.def.key)}
                className={cn(coralPill, "mt-auto self-start")}
                aria-label={`${row.added || row.halfDone ? "Edit" : "Add"} ${row.def.label.toLowerCase()}`}
              >
                {row.added || row.halfDone ? "Edit" : "Add"}
              </button>
            )}
          </li>
        ))}
      </ul>
    </Band>
  );
}
