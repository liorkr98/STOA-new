import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { MessageCircle, Heart, Lock, Eye, BadgeCheck } from "lucide-react";
import { cn } from "@/lib/design/cn";
import { compact } from "@/lib/format";
import { publicTypeLabel } from "@/lib/compose/modes";
import type { Report } from "@/lib/types";
import { Avatar } from "./ui/avatar";
import { EditedFlag } from "./report/edited-flag";
import { Chip, StanceChip, TickerChip } from "@/components/ui/chip";
import { Card } from "@/components/ui/card";
import { labelCase } from "@/lib/design/label";
import { CartTap } from "@/components/interest-cart/cart-tap";

export function ReportCard({
  report,
  promoted = false,
  editedAt = null,
}: {
  report: Report;
  promoted?: boolean;
  /** When this publication was last edited, if it ever was. */
  editedAt?: string | null;
}) {
  const author = report.author;
  const when = report.published_at ?? report.created_at;
  const locked = report.access !== "free";

  return (
    <Card as="article" className="p-5 transition-colors duration-[var(--dur-1)] ease-[var(--ease-hover)] hover:border-border-strong">
      {promoted && (
        <p className="t-meta mb-2 text-ticker font-medium text-accent">Promoted</p>
      )}
      <div className="flex items-center justify-between gap-3">
        {author ? (
          <Link href={`/analyst/${author.handle}`} className="flex items-center gap-3">
            <Avatar src={author.avatar_url} name={author.display_name} size="md" />
            <div className="flex flex-col leading-tight">
              <span className="flex items-center gap-1.5 text-body font-semibold">
                {author.display_name}
                {author.verified && <BadgeCheck size={13} className="text-accent" aria-label="Verified" />}
              </span>
              <span className="t-meta flex items-center gap-1.5">
                <span>
                  @{author.handle} · {formatDistanceToNow(new Date(when), { addSuffix: true })}
                </span>
                {editedAt ? <EditedFlag editedAt={editedAt} /> : null}
              </span>
            </div>
          </Link>
        ) : (
          <div className="flex items-center gap-3">
            <Avatar src={null} name="Analyst" size="md" />
            <div className="flex flex-col leading-tight">
              <span className="text-body font-semibold">Analyst</span>
              <span className="t-meta">
                {formatDistanceToNow(new Date(when), { addSuffix: true })}
              </span>
            </div>
          </div>
        )}
        <div className="flex items-center gap-2">
          <Chip>{labelCase(publicTypeLabel(report.type))}</Chip>
          {report.ticker ? <TickerChip ticker={report.ticker} /> : null}
          {report.ticker && report.stance ? <StanceChip direction={report.stance} /> : null}
          {report.ticker ? <CartTap ticker={report.ticker} from={{ id: report.id, title: report.title ?? "", analyst: author?.display_name ?? null }} /> : null}
        </div>
      </div>

      <Link href={`/report/${report.id}`} className="mt-4 block">
        {report.title && <h3 className="t-title">{report.title}</h3>}
        {report.summary && (
          <p className={cn("t-body mt-2", report.type === "short_post" && "text-text")}>
            {report.summary}
          </p>
        )}
      </Link>

      <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
        <div className="flex items-center gap-4 text-text-mute">
          <span className="inline-flex items-center gap-1 text-body">
            <Heart size={15} aria-hidden /> <span className="num">{compact(report.likes)}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-body">
            <MessageCircle size={15} aria-hidden /> <span className="num">{compact(report.comment_count)}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-body">
            <Eye size={15} aria-hidden /> <span className="num">{compact(report.views)}</span>
          </span>
        </div>
        {locked && (
          <span className="inline-flex items-center gap-1 text-ticker font-medium text-accent">
            <Lock size={13} aria-hidden />
            {report.access === "paid" ? "Pay-per-report" : "Subscribers"}
          </span>
        )}
      </div>
    </Card>
  );
}
