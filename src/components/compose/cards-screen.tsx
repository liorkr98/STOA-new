"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import type { CardKind } from "@/lib/feed/card-schema";
import { CARD_INTENTS, cardName, type CardUsage, type DraftCard } from "@/lib/compose/cards";
import { LiveCardPreview as CardPreview } from "@/components/compose/live-card-preview";
import { Band } from "@/components/ui/band";
import { coralPill } from "@/components/ui/chip";
import { cn } from "@/lib/design/cn";

/**
 * The Cards screen: the deck in one block, every kind of card in another.
 *
 * Each card in the deck is a grey-well row (its number and name, a small
 * picture of it, where it is placed, one coral Edit). Order moves with the
 * arrows here or by dragging in the toolbox tray. Adding is one press on a
 * kind's tile; the editor opens on the new card.
 */
export function CardsScreen({
  typeNoun,
  cards,
  usage,
  onEdit,
  onAdd,
  onMove,
  onDraftFromText,
}: {
  typeNoun: string;
  cards: DraftCard[];
  usage: Map<string, CardUsage>;
  onEdit: (id: string) => void;
  onAdd: (kind: CardKind) => void;
  onMove: (id: string, toIndex: number) => void;
  /** Present when there is writing for the assistant to draft cards from. */
  onDraftFromText?: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <Band
        block
        className="band-flush"
        title={`In this ${typeNoun}`}
        accent={typeNoun}
        badge={<span className="num text-ticker text-text-mute">{cards.length}</span>}
        controls={
          onDraftFromText ? (
            <button
              type="button"
              onClick={onDraftFromText}
              className="focus-ring rounded-button border border-border px-3 py-1.5 text-ticker text-text transition-colors hover:border-[var(--ink)]"
            >
              Draft cards from my text
            </button>
          ) : null
        }
      >
        {cards.length === 0 ? (
          <p className="rounded-inner bg-surface-2 p-4 text-body text-text-mute">No cards yet.</p>
        ) : (
          <ol className="flex flex-col gap-3">
            {cards.map((c, i) => {
              const u = usage.get(c.id);
              const where = [u?.inVideo ? "In video" : null, u?.inResearch ? "In text" : null]
                .filter(Boolean)
                .join(" · ");
              return (
                <li key={c.id} className="flex items-center gap-3 rounded-inner bg-surface-2 p-3">
                  <div className="flex shrink-0 flex-col">
                    <button
                      type="button"
                      aria-label={`Move ${cardName(c)} up`}
                      disabled={i === 0}
                      onClick={() => onMove(c.id, i - 1)}
                      className="focus-ring rounded p-0.5 text-text-mute hover:text-text disabled:opacity-30"
                    >
                      <ArrowUp size={14} aria-hidden />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${cardName(c)} down`}
                      disabled={i === cards.length - 1}
                      onClick={() => onMove(c.id, i + 1)}
                      className="focus-ring rounded p-0.5 text-text-mute hover:text-text disabled:opacity-30"
                    >
                      <ArrowDown size={14} aria-hidden />
                    </button>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body font-semibold text-text">
                      <span className="num mr-1.5 text-text-mute">{i + 1}</span>
                      {cardName(c)}
                    </p>
                    <p className="num text-ticker text-text-mute">{where || "Not placed"}</p>
                  </div>
                  <div className="pointer-events-none hidden max-h-24 w-40 shrink-0 select-none overflow-hidden rounded-inner sm:block" inert>
                    <CardPreview card={c} compact />
                  </div>
                  <button type="button" onClick={() => onEdit(c.id)} className={cn(coralPill, "shrink-0")}>
                    Edit
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </Band>

      <Band block className="band-flush" title="Add a card" accent="card">
        <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {CARD_INTENTS.flatMap((intent) =>
            intent.kinds.map((spec) => (
              <li key={spec.kind} className="flex flex-col gap-1.5 rounded-inner bg-surface-2 p-3.5">
                <span className="text-ticker text-text-mute">{intent.label}</span>
                <span className="text-body font-semibold text-text">{spec.label}</span>
                <button type="button" onClick={() => onAdd(spec.kind)} className={cn(coralPill, "mt-1 self-start")}>
                  Add
                </button>
              </li>
            )),
          )}
        </ul>
      </Band>
    </div>
  );
}
