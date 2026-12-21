import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { format } from "date-fns";
import { getSessionProfile } from "@/lib/db/auth";
import { getWallet, listTransactions } from "@/lib/db/wallet";
import { usd } from "@/lib/format";
import { buttonClass } from "@/components/ui/button";
import { TopUpButton } from "@/components/wallet/top-up-button";
import { ConvertCreditsButton } from "@/components/wallet/convert-credits-button";
import type { TxnType } from "@/lib/types";
import { Band } from "@/components/ui/band";
import { PageHead } from "@/components/ui/page-head";

export const metadata: Metadata = { title: "Wallet" };

const txnLabel: Record<TxnType, string> = {
  deposit: "Top-up",
  report_unlock: "Report unlock",
  subscription: "Subscription",
  payout: "Payout",
  refund: "Refund",
  ai_spend: "AI usage",
  conversion: "Credits purchase",
};

export default async function WalletPage() {
  const profile = await getSessionProfile();
  if (!profile) redirect("/sign-in");

  const [wallet, txns] = await Promise.all([
    getWallet(profile.id),
    listTransactions(profile.id),
  ]);

  const balance = wallet?.balance ?? 0;

  return (
    <div className="mx-auto flex max-w-[var(--w-reading)] flex-col gap-8">
      <PageHead title="Wallet" sub="Credits and spending.">
        <TopUpButton />
      </PageHead>

      {/* Metric strip */}
      <div className="grid grid-cols-2 gap-2.5 md:gap-3.5">
        <div className="rounded-inner bg-surface-2 px-5 py-4">
          <div className="num text-ticker text-text-mute">Balance</div>
          <div className="mt-2.5 text-headline font-semibold tracking-tight">{usd(balance, { cents: true })}</div>
        </div>
        <div className="rounded-inner bg-surface-2 px-5 py-4">
          <div className="num text-ticker text-text-mute">AI credits</div>
          <div className="mt-2.5 text-headline font-semibold tracking-tight">{wallet?.ai_credits ?? 0}</div>
        </div>
      </div>

      {/* Buy AI credits (packages + note live in ConvertCreditsButton) */}
      <ConvertCreditsButton balance={balance} />

      {/* Payment method */}
      <Band title="Payment method" accent="Payment" block className="band-flush">
        <div className="mt-2 flex items-center gap-4 rounded-inner bg-surface-2 p-5">
          <span className="num flex h-10 w-10 flex-none items-center justify-center rounded-inner bg-surface text-body font-medium">
            PP
          </span>
          <div className="flex-1">
            <p className="text-body">PayPal</p>
            <p className="num mt-1 text-ticker text-[var(--error)]">Not connected</p>
          </div>
          <button type="button" className={buttonClass("ghost", "sm")} disabled>
            Connect
          </button>
        </div>
      </Band>

      {/* Activity */}
      <Band title="Activity" accent="Activity" block className="band-flush">
        {txns.length === 0 ? (
          <p className="t-meta mt-3">No activity yet.</p>
        ) : (
          <>
            <div className="num hidden grid-cols-[120px_1fr_110px] gap-5 border-b border-border py-3 text-ticker text-text-mute md:grid">
              <div>Date</div>
              <div>Description</div>
              <div className="text-right">Amount</div>
            </div>
            {txns.map((t) => {
              const credit = t.amount >= 0;
              const isCreditsTxn = t.type === "ai_spend" || t.type === "conversion";
              return (
                <div
                  key={t.id}
                  className="num flex items-center justify-between gap-5 border-b border-border py-3 text-ticker md:grid md:grid-cols-[120px_1fr_110px]"
                >
                  <div className="hidden text-text-mute md:block">
                    {format(new Date(t.created_at), "MMM d, yyyy")}
                  </div>
                  <div className="min-w-0">
                    <span className="font-sans text-body">{txnLabel[t.type]}</span>
                    {t.memo && <span className="ml-2 text-text-mute">{t.memo}</span>}
                    <span className="ml-2 text-text-mute md:hidden">
                      {format(new Date(t.created_at), "MMM d")}
                    </span>
                  </div>
                  <div
                    className="shrink-0 text-right font-semibold"
                    style={{ color: "var(--text)" }}
                  >
                    {isCreditsTxn && t.credits != null
                      ? `${t.credits >= 0 ? "+" : ""}${t.credits} cr`
                      : `${credit ? "+" : ""}${usd(t.amount, { cents: true })}`}
                  </div>
                </div>
              );
            })}
          </>
        )}
      </Band>
    </div>
  );
}
