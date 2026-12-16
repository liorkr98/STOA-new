import type { Extensions } from "@tiptap/core";
import { extensionList } from "./extension-list";
import { ChartReadNode } from "./nodes/chart-read-node";
import { ComparisonReadNode } from "./nodes/comparison-read-node";
import { CardReadNode } from "./nodes/card-read-node";

/**
 * The publication page's extension set. Same document as the editor. Charts
 * use the picture saved at publish, and a comparison is drawn without the
 * chart library, so a written piece does not download it.
 */
export function buildReaderExtensions(): Extensions {
  return extensionList({
    editable: false,
    chart: ChartReadNode,
    comparison: ComparisonReadNode,
    card: CardReadNode,
  });
}
