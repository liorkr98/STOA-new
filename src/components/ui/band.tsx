import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/design/cn";
import { SectionHeading } from "@/components/ui/section-heading";

/**
 * A full-width department of a page: a SectionHeading (headline, optional
 * note, "See all" link) over its content. Bands are
 * peers stacked down the page, never nested, and each shows only its top few
 * items while pointing at a fuller page.
 *
 * Shared by Today (/home) and Markets, which are the same newspaper applied to
 * publications and to instruments.
 */
export function Band({
  title,
  accent,
  block = false,
  note,
  seeAllHref,
  seeAllLabel = "See all",
  badge,
  controls,
  children,
  className,
  id,
}: {
  id?: string;
  title: string;
  /** One word of the title drawn in coral (the block rule). */
  accent?: string;
  /** A white card with the coral top edge, as Today's blocks. */
  block?: boolean;
  note?: string;
  seeAllHref?: string;
  seeAllLabel?: string;
  badge?: ReactNode;
  controls?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section id={id} className={cn("band", block && "band-block", className)} aria-label={title}>
      <SectionHeading
        className="band-head"
        title={accent ? <Accented text={title} word={accent} /> : title}
        note={note}
        href={seeAllHref}
        linkLabel={seeAllLabel}
      >
        {badge}
        {controls}
      </SectionHeading>

      {children}
    </section>
  );
}

/** The title with its one coral word; the plain title when the word is not in it. */
export function Accented({ text, word }: { text: string; word: string }) {
  const at = text.indexOf(word);
  if (at < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, at)}
      <span className="text-coral">{word}</span>
      {text.slice(at + word.length)}
    </>
  );
}

/** A column heading inside a band, one weight below the band header itself. */
export function BandColumnHead({ title, seeAllHref }: { title: string; seeAllHref?: string }) {
  return (
    <div className="band-col-head">
      <h3 className="band-col-title">{title}</h3>
      {seeAllHref ? (
        <Link href={seeAllHref} className="band-see-all focus-ring">
          See all
          <span aria-hidden> →</span>
        </Link>
      ) : null}
    </div>
  );
}
