"use client";

import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { FeedCardView } from "@/components/feed/feed-card-view";
import { useReaderCards } from "@/components/report/reader-cards";

/** A placed evidence card on a published page. No chart library. */
export function CardReadView({ node }: NodeViewProps) {
  const cardId = String(node.attrs.cardId ?? "");
  const reader = useReaderCards();
  const placed = reader?.cards.find((c) => c.id === cardId);
  if (!placed) return <NodeViewWrapper data-card-node="" className="hidden" />;
  return (
    <NodeViewWrapper data-card-node="" contentEditable={false} className="report-card-slot">
      <FeedCardView card={placed} ticker={reader?.ticker} onSealedTap={reader?.onSealedTap} />
    </NodeViewWrapper>
  );
}
