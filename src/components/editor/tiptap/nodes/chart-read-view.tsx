"use client";

import { useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { mediaSrc } from "@/lib/media/storage-url";

/** A published chart. The picture taken at publish, or the ticker if there is none. */
export function ChartReadView({ node }: NodeViewProps) {
  const ticker = String(node.attrs.ticker ?? "");
  const range = String(node.attrs.range ?? "");
  const shot = node.attrs.screenshotUrl ? String(node.attrs.screenshotUrl) : "";
  const src = shot ? mediaSrc(shot) : null;
  const [failed, setFailed] = useState(false);
  const label = ticker ? `Price chart for ${ticker}${range ? ` over ${range}` : ""}` : "Chart";
  return (
    <NodeViewWrapper
      contentEditable={false}
      role="figure"
      aria-label={label}
      className="my-4 overflow-hidden rounded-panel border border-border bg-surface"
    >
      {src && !failed ? (
        // Stored screenshots are not next/image sources. Same as the editor's read path.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={label} onError={() => setFailed(true)} className="block w-full" />
      ) : (
        <div className="flex h-48 items-center justify-center">
          <span className="num text-ticker text-text-mute">{ticker || "Chart"}</span>
        </div>
      )}
    </NodeViewWrapper>
  );
}
