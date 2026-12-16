import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ComparisonReadView } from "@/components/editor/tiptap/nodes/comparison-read-view";

/** Same comparisonNode document as the editor, drawn without the chart library. */
export const ComparisonReadNode = Node.create({
  name: "comparisonNode",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      symbols: { default: ["NVDA", "AMD"] },
      metric: { default: "revenue" },
      years: { default: 5 },
      kind: { default: "line" },
      comparison: { default: null },
      source: { default: null },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-comparison-node]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-comparison-node": "" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ComparisonReadView);
  },
});