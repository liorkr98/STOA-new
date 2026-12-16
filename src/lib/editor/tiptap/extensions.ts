import type { Extensions } from "@tiptap/core";
import { extensionList } from "./extension-list";
import { ChartNode } from "./nodes/chart-node";
import { ComparisonNode } from "./nodes/comparison-node";
import { CardNode } from "./nodes/card-node";

/** The editor's extension set, including the live chart libraries. */
export function buildExtensions({
  editable = true,
}: { editable?: boolean } = {}): Extensions {
  return extensionList({ editable, chart: ChartNode, comparison: ComparisonNode, card: CardNode });
}
