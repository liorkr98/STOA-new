import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getVerifiedSessionEmail } from "@/lib/db/auth";
import { interestCartFlag, interestCartOpenTo } from "@/lib/flags/interest-cart";
import { LegalSection } from "@/components/legal/legal-page-shell";
import { PageHead } from "@/components/ui/page-head";
import { EXTENSION_PRIVACY_CONTENT } from "@/lib/legal/extension-privacy";

/** Not linked from the site and not in the sitemap until legal review is done. */
export const metadata: Metadata = {
  title: "Stoa Interest Cart extension: privacy",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * Behind FEATURE_INTEREST_CART like the extension it describes: a 404 unless
 * the cart is on for everyone, or the signed-in reader is on the allowlist.
 * With the flag "on" at launch it is public, as the Chrome Web Store listing
 * needs.
 */
export default async function ExtensionPrivacyPage() {
  const flag = interestCartFlag();
  if (flag.state !== "on" && !interestCartOpenTo(await getVerifiedSessionEmail(), flag)) notFound();
  return (
    <div className="mx-auto max-w-[var(--w-reading)] gutter-x py-16">
      <div role="note" className="mb-8 rounded-inner border border-[var(--notice-edge)] bg-[var(--notice-soft)] px-4 py-3 text-body text-text">
        <strong>DRAFT – pending legal review.</strong> This page is not final and is not linked from Stoa yet.
      </div>
      <PageHead
        title="Stoa Interest Cart: privacy"
        sub="For the Chrome extension that works with YouTube. Last updated 28 October 2026."
      />
      <div className="mt-8 flex flex-col gap-6">
        {EXTENSION_PRIVACY_CONTENT.map((section) => (
          <LegalSection key={section.title} {...section} />
        ))}
      </div>
    </div>
  );
}
