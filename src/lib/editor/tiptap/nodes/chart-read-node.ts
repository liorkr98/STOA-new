import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { ChartReadView } from "@/components/editor/tiptap/nodes/chart-read-view";

/** Same chartNode document as the editor, drawn from the published picture. */
export const ChartReadNode = Node.create({
  name: "chartNode",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      nodeId: { default: null },
      ticker: { default: "" },
      range: { default: "3M" },
      kind: { default: "area" },
      annotations: { default: [] },
      visibleRange: { default: null },
      screenshotUrl: { default: null },
      indicators: { default: [] },
      sourceText: { default: "" },
      studies: { default: [] },
      engine: { default: "lightweight" },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-chart-node]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-chart-node": "" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ChartReadView);
  },
});
