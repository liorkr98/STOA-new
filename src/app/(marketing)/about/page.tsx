import type { Metadata } from "next";
import { PageHead } from "@/components/ui/page-head";
import { Band } from "@/components/ui/band";

export const metadata: Metadata = { title: "About" };

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-[var(--w-reading)] gutter-x py-16">
      <PageHead title="About Stoa" sub="A marketplace for independent stock research." />
      <Band title="The idea behind Stoa" accent="idea" block>
      <p className="t-body">
        Stoa is a marketplace for independent stock research. Analysts publish their work and set
        their own pricing; investors pay for the voices they trust.
      </p>
      <p className="t-body mt-4">
        The name comes from the ancient Athenian Stoa, a public colonnade where people gathered to
        argue ideas and do business. That is the spirit here: open debate and real accountability.
      </p>
      <p className="t-body mt-4">
        Unlike legacy research platforms, analysts on Stoa own their subscriber relationships.
      </p>
      </Band>
    </div>
  );
}
