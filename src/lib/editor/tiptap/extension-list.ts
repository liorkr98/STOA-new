import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Highlight from "@tiptap/extension-highlight";
import { Mathematics } from "@tiptap/extension-mathematics";
import type { AnyExtension, Extensions } from "@tiptap/core";
import { Callout } from "./callout";
import { OpinionMark } from "./opinion-mark";
import { TickerMark } from "./ticker-mark";
import { Dir } from "./dir-attribute";
import { DataFigureNode } from "./nodes/data-figure-node";
import { CompareNode } from "./nodes/compare-node";
import { FinancialTableNode } from "./nodes/financial-table-node";
import { StatementNode } from "./nodes/statement-node";
import { EstimatesNode } from "./nodes/estimates-node";
import { EmbedNode } from "./nodes/embed-node";
import { ImageNode } from "./nodes/image-node";
import { NapkinNode } from "./nodes/napkin-node";
import { ValuationNode } from "./nodes/valuation-node";
import { ScenarioNode } from "./nodes/scenario-node";
import { VideoNode } from "./nodes/video-node";

/**
 * The shared document schema. Chart and comparison are passed in so the editor
 * can mount the live libraries and a publication can render without them.
 */
export function extensionList({
  editable = true,
  chart,
  comparison,
  card,
}: {
  editable?: boolean;
  chart: AnyExtension;
  comparison: AnyExtension;
  card: AnyExtension;
}): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3] },
      codeBlock: false,
      link: {
        openOnClick: false,
        autolink: true,
        HTMLAttributes: { rel: "noopener noreferrer nofollow" },
      },
      dropcursor: { color: "var(--ink)", width: 2 },
    }),
    Callout,
    card,
    chart,
    DataFigureNode,
    CompareNode,
    FinancialTableNode,
    StatementNode,
    EstimatesNode,
    comparison,
    EmbedNode,
    ImageNode,
    NapkinNode,
    ValuationNode,
    ScenarioNode,
    VideoNode,
    Highlight.configure({ multicolor: true }),
    OpinionMark,
    TickerMark,
    Mathematics,
    Dir,
    ...(editable
      ? [
          Placeholder.configure({
            placeholder: ({ node }) =>
              node.type.name === "heading"
                ? "Section heading"
                : "Write your analysis, or press / for blocks and data",
            includeChildren: false,
          }),
        ]
      : []),
  ];
}
