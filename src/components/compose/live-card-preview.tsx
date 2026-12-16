"use client";

import type { ComponentProps } from "react";
import { CardChart } from "@/components/compose/card-chart";
import { CardPreview } from "@/components/compose/card-preview";

/** The studio's card preview, with the live chart. Published pages do not use this. */
export function LiveCardPreview(props: Omit<ComponentProps<typeof CardPreview>, "Chart">) {
  return <CardPreview {...props} Chart={CardChart} />;
}
