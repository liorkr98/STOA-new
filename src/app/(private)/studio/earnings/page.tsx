import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Banknote } from "lucide-react";
import { getSessionProfile } from "@/lib/db/auth";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHead } from "@/components/ui/page-head";

export const metadata: Metadata = { title: "Earnings" };

export default async function EarningsPage() {
  const profile = await getSessionProfile();
  if (!profile) redirect("/sign-in");

  return (
    <div className="mx-auto max-w-[var(--w-reading)]">
      <PageHead title="Earnings" sub="Payouts are not live yet." />
      <div className="mt-8">
        <EmptyState
          icon={<Banknote size={32} />}
          title="PayPal payouts are still being wired"
          body="When they are live, this page will show gross, the 10% platform fee, and your net."
        />
      </div>
    </div>
  );
}
