"use client";

import { useRef, useState, useTransition } from "react";
import * as Popover from "@radix-ui/react-popover";
import { ArrowUp, BarChart3, ChartLine, FileText, Paperclip, Tag, TrendingUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StanceChip, TickerChip } from "@/components/ui/chip";
import { cn } from "@/lib/design/cn";
import { postMessageAction } from "@/app/actions/communities";
import { postPollAction } from "@/app/actions/community-admin";
import { publicationIdFrom, TICKER_PATTERN } from "@/lib/communities/chat";
import type { ChartRange, CommunityMessage, Direction, MessageAttachment } from "@/lib/db/communities";

type Kind = "stance" | "ticker" | "chart" | "post" | "poll";

const KINDS: { kind: Kind; label: string; hint: string; Icon: typeof Tag }[] = [
  { kind: "stance", label: "Stance", hint: "A ticker and where you lean", Icon: TrendingUp },
  { kind: "ticker", label: "Ticker", hint: "Point at a stock", Icon: Tag },
  { kind: "chart", label: "Chart", hint: "A price chart for a range", Icon: ChartLine },
  { kind: "post", label: "Stoa post", hint: "Share a video, brief or thesis", Icon: FileText },
  { kind: "poll", label: "Poll", hint: "Ask members a question", Icon: BarChart3 },
];

const RANGES: ChartRange[] = ["1D", "1W", "1M", "1Y"];
const DIRECTIONS: Direction[] = ["long", "short", "hold"];

/**
 * The message box. One optional attachment per message, picked from the
 * Attach menu. A stance is frozen once sent: only the words can be edited.
 */
export function Composer({
  communityId,
  channelId,
  channelName,
  canPoll,
  onSent,
}: {
  communityId: string;
  channelId: string;
  channelName: string;
  canPoll: boolean;
  onSent: (m: CommunityMessage) => void;
}) {
  const [body, setBody] = useState("");
  const [attach, setAttach] = useState<MessageAttachment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [held, setHeld] = useState(false);
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  function send() {
    if (pending || (!body.trim() && !attach)) return;
    setError(null);
    setHeld(false);
    start(async () => {
      const res = await postMessageAction({ communityId, channelId, body, attach });
      if (res.ok) {
        setBody("");
        setAttach(null);
        setHeld(Boolean(res.message.held_at));
        onSent(res.message);
        inputRef.current?.focus();
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <div className="border-t border-border bg-paper pt-3">
      {attach && (
        <div className="mb-2 flex items-center gap-2">
          <AttachmentPreview attach={attach} />
          <button
            type="button"
            onClick={() => setAttach(null)}
            className="tap-target focus-ring rounded-chip text-text-mute hover:text-text"
            aria-label="Remove attachment"
          >
            <X size={16} />
          </button>
        </div>
      )}
      <div className="flex items-end gap-2 rounded-field border border-border bg-surface p-1.5 focus-within:border-border-strong">
        <AttachMenu
          onPick={setAttach}
          canPoll={canPoll}
          onPoll={async (question, options) => {
            const res = await postPollAction({ communityId, channelId, question, options });
            if (res.ok) onSent(res.message);
            return res.ok ? null : res.error;
          }}
        />
        <textarea
          ref={inputRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          maxLength={4000}
          placeholder={`Message #${channelName}`}
          aria-label={`Message ${channelName}`}
          className="max-h-40 min-h-9 flex-1 resize-none bg-transparent px-1 py-1.5 text-body outline-none [field-sizing:content]"
        />
        <Button size="sm" onClick={send} disabled={pending || (!body.trim() && !attach)} aria-label="Send" className="h-9 w-9 px-0">
          <ArrowUp size={18} aria-hidden />
        </Button>
      </div>
      {error && <p role="alert" className="t-meta mt-1.5 text-error">{error}</p>}
      {held && (
        <p role="status" className="t-meta mt-1.5">
          The Guard bot is holding your message until a moderator looks at it. Only you can see it for now.
        </p>
      )}
    </div>
  );
}

function AttachmentPreview({ attach }: { attach: MessageAttachment }) {
  switch (attach.kind) {
    case "stance":
      return (
        <span className="flex items-center gap-1.5">
          <TickerChip ticker={attach.ticker} />
          <StanceChip direction={attach.direction} />
        </span>
      );
    case "ticker":
      return <TickerChip ticker={attach.ticker} />;
    case "chart":
      return (
        <span className="flex items-center gap-1.5 text-ticker text-text-mute">
          <TickerChip ticker={attach.ticker} /> {attach.range} chart
        </span>
      );
    case "post":
      return <span className="text-ticker text-text-mute">Stoa post attached</span>;
    default:
      return null;
  }
}

function AttachMenu({
  onPick,
  canPoll,
  onPoll,
}: {
  onPick: (a: MessageAttachment) => void;
  canPoll: boolean;
  onPoll: (question: string, options: string[]) => Promise<string | null>;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind | null>(null);
  const [ticker, setTicker] = useState("");
  const [direction, setDirection] = useState<Direction>("long");
  const [range, setRange] = useState<ChartRange>("1M");
  const [link, setLink] = useState("");
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [pollError, setPollError] = useState<string | null>(null);
  const [polling, startPoll] = useTransition();
  const kinds = KINDS.filter((k) => k.kind !== "poll" || canPoll);

  const symbol = ticker.trim().replace(/^\$/, "").toUpperCase();
  const tickerOk = TICKER_PATTERN.test(symbol);
  const postId = publicationIdFrom(link);
  const ready =
    kind === "post" ? Boolean(postId) : kind === "poll" ? question.trim().length > 0 && options.filter((o) => o.trim()).length >= 2 : tickerOk;

  function reset(next: boolean) {
    setOpen(next);
    if (!next) {
      setKind(null);
      setTicker("");
      setLink("");
      setQuestion("");
      setOptions(["", ""]);
      setPollError(null);
    }
  }

  function add() {
    if (!kind || !ready) return;
    if (kind === "poll") {
      setPollError(null);
      startPoll(async () => {
        const err = await onPoll(question, options);
        if (err) setPollError(err);
        else reset(false);
      });
      return;
    }
    if (kind === "stance") onPick({ kind, ticker: symbol, direction });
    else if (kind === "ticker") onPick({ kind, ticker: symbol });
    else if (kind === "chart") onPick({ kind, ticker: symbol, range });
    else if (postId) onPick({ kind: "post", publicationId: postId });
    reset(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={reset}>
      <Popover.Trigger asChild>
        <button type="button" aria-label="Attach" className="tap-target focus-ring flex h-9 items-center gap-1.5 rounded-button px-2.5 text-ticker font-semibold text-text-mute hover:bg-surface-2 hover:text-text">
          <Paperclip size={16} aria-hidden />
          <span className="hidden sm:inline">Attach</span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={8}
          className="z-50 w-[min(340px,calc(100vw-24px))] rounded-panel border border-border bg-surface p-2 focus:outline-none"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          {!kind ? (
            <ul>
              {kinds.map(({ kind: k, label, hint, Icon }) => (
                <li key={k}>
                  <button
                    type="button"
                    onClick={() => setKind(k)}
                    className="focus-ring flex w-full items-center gap-3 rounded-inner px-2.5 py-2 text-left hover:bg-surface-2"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-inner bg-surface-2">
                      <Icon size={16} aria-hidden />
                    </span>
                    <span>
                      <span className="block text-body font-semibold">{label}</span>
                      <span className="t-meta block">{hint}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex flex-col gap-3 p-2">
              <p className="t-title">{KINDS.find((k) => k.kind === kind)!.label}</p>
              {kind === "poll" ? (
                <div className="flex flex-col gap-2">
                  <input
                    autoFocus
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                    maxLength={200}
                    placeholder="Your question"
                    aria-label="Poll question"
                    className="h-10 rounded-field border border-border bg-surface px-3 text-body focus-ring"
                  />
                  {options.map((o, i) => (
                    <input
                      key={i}
                      value={o}
                      onChange={(e) => setOptions(options.map((x, j) => (j === i ? e.target.value : x)))}
                      maxLength={80}
                      placeholder={`Option ${i + 1}`}
                      aria-label={`Option ${i + 1}`}
                      className="h-9 rounded-field border border-border bg-surface px-3 text-body focus-ring"
                    />
                  ))}
                  {options.length < 4 && (
                    <Button variant="plain" size="sm" className="self-start" onClick={() => setOptions([...options, ""])}>
                      Add an option
                    </Button>
                  )}
                  {pollError && <p role="alert" className="t-meta text-error">{pollError}</p>}
                </div>
              ) : kind === "post" ? (
                <input
                  autoFocus
                  value={link}
                  onChange={(e) => setLink(e.target.value)}
                  placeholder="Paste the post's link"
                  aria-label="Stoa post link"
                  className="h-10 rounded-field border border-border bg-surface px-3 text-body focus-ring"
                />
              ) : (
                <input
                  autoFocus
                  value={ticker}
                  onChange={(e) => setTicker(e.target.value.toUpperCase())}
                  placeholder="Ticker, like NVDA"
                  aria-label="Ticker"
                  className="h-10 rounded-field border border-border bg-surface px-3 t-ticker text-body focus-ring"
                />
              )}
              {kind === "stance" && (
                <Segmented
                  label="Stance"
                  options={DIRECTIONS}
                  value={direction}
                  onChange={setDirection}
                  render={(d) => d[0].toUpperCase() + d.slice(1)}
                />
              )}
              {kind === "chart" && <Segmented label="Range" options={RANGES} value={range} onChange={setRange} render={(r) => r} />}
              <div className="flex justify-between gap-2">
                <Button variant="plain" size="sm" onClick={() => setKind(null)}>
                  Back
                </Button>
                <Button size="sm" onClick={add} disabled={!ready || polling}>
                  {kind === "poll" ? (polling ? "Posting" : "Post poll") : "Add"}
                </Button>
              </div>
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  render,
}: {
  label: string;
  options: T[];
  value: T;
  onChange: (v: T) => void;
  render: (v: T) => string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-button bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={o === value}
          onClick={() => onChange(o)}
          className={cn(
            "focus-ring h-8 flex-1 rounded-button text-ticker font-semibold transition-colors",
            o === value ? "bg-surface text-text shadow-[inset_0_0_0_1px_var(--border-strong)]" : "text-text-mute hover:text-text",
          )}
        >
          {render(o)}
        </button>
      ))}
    </div>
  );
}
