import Link from "next/link";
import type { Metadata } from "next";
import { PageHead } from "@/components/ui/page-head";
import { Band } from "@/components/ui/band";
import { coralPill } from "@/components/ui/chip";

export const metadata: Metadata = { title: "Pricing" };

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-[var(--w-standard)] gutter-x py-16">
      <PageHead
        title="Pricing"
        sub="Browsing is free. Analysts set their own prices; Stoa takes a flat 10% of what they earn."
      />

      <div className="mt-10 grid gap-5 md:grid-cols-2">
        <Band title="For investors" accent="investors" block className="band-flush">
          <p className="t-body">
            Free to browse, follow analysts, and read free posts. Pay only when you subscribe to an
            analyst or unlock a paid report.
          </p>
          <Link href="/sign-up" className={`${coralPill} mt-5`}>
            Join free
          </Link>
        </Band>
        <Band title="For analysts" accent="analysts" block className="band-flush">
          <p className="t-body">
            Set monthly subscriptions ($5 to $200) and per-report prices ($1 to $50). You keep 90%
            of every transaction and own your subscriber list.
          </p>
          <Link href="/become-analyst" className={`${coralPill} mt-5`}>
            Start publishing
          </Link>
        </Band>
      </div>
    </div>
  );
}
