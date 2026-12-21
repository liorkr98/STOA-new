"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { StanceChip, TickerChip } from "@/components/ui/chip";
import { Sparkline } from "@/components/charts/sparkline";
import { PollCard } from "@/components/polls/poll-card";
import type { Poll } from "@/lib/db/polls";
import type { BoardroomMessage } from "@/lib/db/boardrooms";

type Attached = Pick<BoardroomMessage, "attachment" | "ticker" | "direction" | "chart_range" | "publication_id">;

/** A post's or reply's one optional attachment. */
export function Attachment({ message, poll, isAuthed = true }: { message: Attached; poll?: Poll | null; isAuthed?: boolean }) {
  if (message.attachment === "poll") {
    return poll ? (
      <div className="mt-3 max-w-md">
        <PollCard poll={poll} isAuthed={isAuthed} />
      </div>
    ) : null;
  }
  return <AttachmentView message={message} />;
}

function AttachmentView({ message: m }: { message: Attached }) {
  switch (m.attachment) {
    case "stance":
      return (
        <div className="mt-2 flex items-center gap-1.5">
          <TickerChip ticker={m.ticker!} href={`/markets/${encodeURIComponent(m.ticker!)}`} />
          <StanceChip direction={m.direction!} />
        </div>
      );
    case "ticker":
      return (
        <div className="mt-2">
          <TickerChip ticker={m.ticker!} href={`/markets/${encodeURIComponent(m.ticker!)}`} />
        </div>
      );
    case "chart":
      return <ChartAttachment ticker={m.ticker!} range={m.chart_range ?? "1M"} />;
    case "post":
      return (
        <Link
          href={`/report/${m.publication_id}`}
          className="focus-ring mt-2 inline-flex items-center gap-2 rounded-inner border border-border bg-surface px-3 py-2 text-body hover:border-border-strong"
        >
          <FileText size={16} aria-hidden className="text-text-mute" />
          Open the Stoa post
        </Link>
      );
    default:
      return null;
  }
}

const RANGE_POINTS: Record<string, number> = { "1D": 2, "1W": 6, "1M": 22, "1Y": 260 };

/** A price chart for the range the author picked. Real prices only: no stand-in line. */
function ChartAttachment({ ticker, range }: { ticker: string; range: string }) {
  const [series, setSeries] = useState<{ t: number; v: number }[] | null>(null);

  useEffect(() => {
    let ignore = false;
    fetch(`/api/market/sparkline?ticker=${encodeURIComponent(ticker)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { series?: { t: number; v: number }[] } | null) => {
        if (!ignore && body?.series && body.series.length >= 2) setSeries(body.series);
      })
      .catch(() => undefined);
    return () => {
      ignore = true;
    };
  }, [ticker]);

  const shown = series ? series.slice(-(RANGE_POINTS[range] ?? 22)) : null;
  const first = shown?.[0];
  const last = shown?.[shown.length - 1];
  const change = first && last ? ((last.v - first.v) / first.v) * 100 : null;
  const since = first ? new Date(first.t * 1000).toLocaleDateString("en-US", { month: "short", day: "numeric" }) : null;

  return (
    <Link
      href={`/markets/${encodeURIComponent(ticker)}`}
      className="focus-ring mt-2 block w-full max-w-sm rounded-inner border border-border bg-surface p-3 hover:border-border-strong"
    >
      <span className="flex items-baseline justify-between gap-3">
        <span className="t-ticker text-ticker font-semibold">{ticker}</span>
        {change !== null && (
          <span className={change >= 0 ? "num text-ticker text-gain" : "num text-ticker text-loss"}>
            {change >= 0 ? "+" : ""}
            {change.toFixed(1)}%
          </span>
        )}
      </span>
      {shown ? (
        <Sparkline data={shown.map((p) => p.v)} width={320} height={72} className="mt-2 h-[72px] w-full" />
      ) : (
        <span className="mt-2 flex h-[72px] items-center justify-center rounded-inner bg-surface-2 text-ticker text-text-mute">
          Chart loading
        </span>
      )}
      <span className="t-meta mt-1 block">{since ? `${range} chart, since ${since}` : `${range} chart`}</span>
    </Link>
  );
}
