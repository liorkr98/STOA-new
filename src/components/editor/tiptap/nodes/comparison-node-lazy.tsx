"use client";

import { useEffect, useState, type ComponentType } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";

function Placeholder() {
  return (
    <NodeViewWrapper>
      <div className="rounded-panel border border-border bg-surface" style={{ minHeight: 240 }} aria-hidden />
    </NodeViewWrapper>
  );
}

export function ComparisonNodeView(props: NodeViewProps) {
  const [View, setView] = useState<ComponentType<NodeViewProps> | null>(null);
  useEffect(() => {
    let live = true;
    void import("./comparison-node-view").then((m) => {
      if (live) setView(() => m.ComparisonNodeView);
    });
    return () => {
      live = false;
    };
  }, []);
  if (!View) return <Placeholder />;
  return <View {...props} />;
}
