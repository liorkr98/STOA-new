"use client";

import { useEffect, useState, type ComponentType } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";

function Placeholder() {
  return (
    <NodeViewWrapper>
      <div className="rounded-panel border border-border bg-surface" style={{ minHeight: 280 }} aria-hidden />
    </NodeViewWrapper>
  );
}

export function ChartNodeView(props: NodeViewProps) {
  const [View, setView] = useState<ComponentType<NodeViewProps> | null>(null);
  useEffect(() => {
    let live = true;
    void import("./chart-node-view").then((m) => {
      if (live) setView(() => m.ChartNodeView);
    });
    return () => {
      live = false;
    };
  }, []);
  if (!View) return <Placeholder />;
  return <View {...props} />;
}
