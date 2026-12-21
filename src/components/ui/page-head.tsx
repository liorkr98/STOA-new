import type { ReactNode } from "react";
import { cn } from "@/lib/design/cn";

/**
 * The opening of a page in the Today and Markets line: the title set at
 * display size, then one muted line (a date, or what the page holds) with any
 * page-wide control on its right.
 */
export function PageHead({
  title,
  sub,
  children,
  className,
}: {
  title: ReactNode;
  sub?: ReactNode;
  /** A page-wide control, set on the right of the sub line. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("page-head", className)}>
      <h1 className="markets-title">{title}</h1>
      {sub || children ? (
        <div className="markets-headline-row">
          {sub ? <p className="markets-dateline">{sub}</p> : <span />}
          {children}
        </div>
      ) : null}
    </header>
  );
}
