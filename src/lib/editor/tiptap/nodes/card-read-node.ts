import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { CardReadView } from "@/components/editor/tiptap/nodes/card-read-view";

/** Same cardNode document as the editor, drawn with the published card. */
export const CardReadNode = Node.create({
  name: "cardNode",
  group: "block",
  atom: true,

  addAttributes() {
    return {
      cardId: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-card-node]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-card-node": "" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(CardReadView);
  },
});
