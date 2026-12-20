import type { ReactNode } from "react";
import { SectionHeading } from "@/components/ui/section-heading";
import { sinceLabel } from "@/lib/today/format";
import type { NewsItem } from "@/lib/market/types";

/**
 * Market news, the one band left on Today until it folds into the feed. A band
 * with nothing in it is not drawn.
 */

function Band({
  title,
  note,
  className,
  children,
}: {
  title: string;
  note?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className={className}>
      <SectionHeading title={title} note={note} />
      <div className="mt-5">{children}</div>
    </section>
  );
}

/** Wire headlines: plain text, source and time beneath, two columns on a desktop. */
export function NewsBand({ items, className }: { items: NewsItem[]; className?: string }) {
  if (items.length === 0) return null;
  return (
    <Band title="Market news" note="Wire headlines, not Stoa research" className={className}>
      <ul className="grid grid-cols-1 gap-x-10 gap-y-5 lg:grid-cols-2">
        {items.map((n) => (
          <li key={n.url} className="min-w-0">
            <a href={n.url} target="_blank" rel="noopener noreferrer" className="focus-ring group block rounded-inner">
              <p className="user-copy text-body font-medium text-text group-hover:underline">{n.headline}</p>
              <p className="num mt-1 text-ticker text-text-mute">
                {n.source ?? "Yahoo Finance"}
                <span aria-hidden> · </span>
                {sinceLabel(n.datetime)}
              </p>
            </a>
          </li>
        ))}
      </ul>
    </Band>
  );
}
