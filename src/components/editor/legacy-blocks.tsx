"use client";

import { BlockEditor } from "@/components/editor/block-editor";
import type { EditorBlock } from "@/lib/editor/types";
import type { FactClaim } from "@/lib/ai/fact-check";
import { ReportCard } from "@/components/report/report-cards";
import type { FeedCard } from "@/lib/feed/types";

/** The old block document. Loaded only when a publication is still in that format. */
export function LegacyBlocks({
  blocks,
  claims,
  isAuthed,
  cards,
  ticker,
}: {
  blocks: EditorBlock[];
  claims?: FactClaim[];
  isAuthed: boolean;
  cards: FeedCard[];
  ticker: string | null;
}) {
  return (
    <div className="flex flex-col gap-8">
      {blocks.map((block) => (
        <section key={block.id}>
          <BlockEditor block={block} onChange={() => {}} readOnly claims={claims} isAuthed={isAuthed} />
        </section>
      ))}
      {cards.length > 0 ? (
        <div className="stoa-prose stoa-prose--read">
          {cards.map((c) => (
            <ReportCard key={c.id} card={c} ticker={ticker} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
