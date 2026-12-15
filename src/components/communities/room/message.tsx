"use client";

import type React from "react";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileText, Clock, Pin } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Chip, StanceChip, TickerChip } from "@/components/ui/chip";
import { Sparkline } from "@/components/charts/sparkline";
import { PollCard } from "@/components/polls/poll-card";
import type { Poll } from "@/lib/db/polls";
import type { ChatAuthor } from "@/lib/communities/chat";
import type { CommunityMessage, CommunityRole } from "@/lib/db/communities";

const BOT_NAMES: Record<string, string> = {
  guard: "Guard bot",
  welcome: "Welcome bot",
  faq: "FAQ bot",
  catchup: "Catch-up bot",
  scout: "Best of scout",
  night: "Night shift",
  market: "Market bot",
};

export function timeOf(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** One chat message: who, when, the words and the one optional attachment. */
export function Message({
  message,
  author,
  role,
  mine,
  poll,
  pinned,
  menu,
}: {
  message: CommunityMessage;
  author: ChatAuthor | null;
  role: CommunityRole | null;
  mine: boolean;
  poll?: Poll | null;
  pinned?: boolean;
  menu?: React.ReactNode;
}) {
  const name = message.bot ? BOT_NAMES[message.bot] ?? "Stoa bot" : author?.name ?? "Member";
  const nameEl = author?.handle ? (
    <Link href={`/analyst/${author.handle}`} className="focus-ring rounded-button font-semibold text-text hover:underline">
      {name}
    </Link>
  ) : (
    <span className="font-semibold text-text">{name}</span>
  );

  return (
    <li className="group relative flex gap-3 rounded-inner px-1 py-2 hover:bg-surface-2/60" id={`m-${message.id}`}>
      <Avatar src={author?.avatarUrl} name={name} size={36} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-ticker">
          {nameEl}
          {role === "owner" && <span className="font-semibold text-coral">Creator</span>}
          {role === "mod" && <span className="font-semibold text-text-mute">Mod</span>}
          {message.bot && <Chip>Bot</Chip>}
          <time dateTime={message.created_at} className="text-text-mute" suppressHydrationWarning>
            {timeOf(message.created_at)}
          </time>
          {message.edited_at && <span className="text-text-mute">edited</span>}
          {pinned && (
            <span className="inline-flex items-center gap-1 text-text-mute">
              <Pin size={12} aria-hidden />
              Pinned
            </span>
          )}
          {mine && message.held_at && (
            <span className="inline-flex items-center gap-1 text-text-mute">
              <Clock size={12} aria-hidden />
              Waiting for a moderator
            </span>
          )}
        </p>
        {message.hidden_at ? (
          <p className="mt-0.5 text-body italic text-text-mute">Hidden by a moderator</p>
        ) : (
          <>
            {message.body && <p className="mt-0.5 whitespace-pre-line break-words text-body text-text">{message.body}</p>}
            {message.attachment === "poll" ? (
              poll ? (
                <div className="mt-2 max-w-md">
                  <PollCard poll={poll} isAuthed />
                </div>
              ) : (
                <p className="t-meta mt-2">Poll</p>
              )
            ) : (
              <AttachmentView message={message} />
            )}
          </>
        )}
      </div>
      {menu && <div className="absolute right-1 top-1">{menu}</div>}
    </li>
  );
}

function AttachmentView({ message: m }: { message: CommunityMessage }) {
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
