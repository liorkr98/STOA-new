"use client";

import { BookOpen, Lock, Check, Minus, X } from "lucide-react";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import Image from "next/image";
import { cn } from "@/lib/design/cn";
import { TickerChart } from "@/components/feed/ticker-chart";
import type { FeedCard, InkValue, ProvenanceInk } from "@/lib/feed/types";
import { mediaSrc } from "@/lib/media/storage-url";

/**
 * Evidence cards in the editorial paper styling. Every value carries its
 * provenance: plain text is the creator's view, CREATOR EST. is the creator's
 * own number, AUTO is an imported market fact. A locked card is sealed
 * (blurred with a lock mark) rather than skipped; tapping it jumps to the
 * unlock card.
 */

export function InkTag({ ink }: { ink: ProvenanceInk }) {
  if (ink === "plain") return null;
  return (
    <span
      className={cn(
        "num ml-1.5 inline-block rounded-chip border px-1 py-px align-middle text-ticker",
        ink === "auto" ? "border-border text-text-mute" : "border-[var(--ink)] text-text",
      )}
    >
      {ink === "auto" ? "Auto" : "Creator est."}
    </span>
  );
}

function Ink({ v, className }: { v: InkValue; className?: string }) {
  return (
    <span className={className}>
      {v.text}
      <InkTag ink={v.ink} />
    </span>
  );
}

/**
 * The card's label. Inside a publication (`.report-card-slot`) it takes the
 * block rule: a heading with its key word, everything after "The", in coral.
 */
function CardHead({ label }: { label: string }) {
  const lead = /^the /i.test(label) ? label.slice(0, 4) : "";
  return (
    <div className="evidence-card-head num text-ticker text-text-mute">
      {lead}
      <span className="evidence-card-word">{label.slice(lead.length)}</span>
    </div>
  );
}

function CardFrame({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("evidence-card flex h-full min-h-0 flex-col rounded-panel border border-border bg-surface p-5 md:p-6", className)}>
      {children}
    </div>
  );
}

function CardBody({
  card,
  ticker,
  chartLive = false,
}: {
  card: FeedCard;
  ticker?: string | null;
  chartLive?: boolean;
}) {
  switch (card.kind) {
    case "thesis":
      return (
        <CardFrame>
          <CardHead label="The case" />
          <h3 className="user-copy mt-2 font-display text-title font-bold leading-[1.2]" dir="auto">{card.title}</h3>
          <p className="mt-3 text-body leading-relaxed text-text-mute">{card.body}</p>
        </CardFrame>
      );
    case "edge":
      return (
        <CardFrame>
          <CardHead label="The edge" />
          <div className="mt-3 grid flex-1 grid-cols-2 gap-2.5">
            <div className="rounded-inner bg-surface-2 p-3.5">
              <div className="num text-ticker text-text-mute">The Street says</div>
              <ul className="mt-2 flex flex-col gap-2 text-body leading-snug text-text-mute">
                {card.street.map((v, i) => (
                  <li key={i}>
                    <Ink v={v} />
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-inner p-3.5 shadow-[inset_0_0_0_1.5px_var(--ink)]">
              <div className="num text-ticker font-semibold text-text">I say</div>
              <ul className="mt-2 flex flex-col gap-2 font-display text-body leading-snug text-text">
                {card.mine.map((v, i) => (
                  <li key={i}>
                    <Ink v={v} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </CardFrame>
      );
    case "path_to_target":
      return (
        <CardFrame>
          <CardHead label="Path to target" />
          <dl className="num mt-4 flex flex-1 flex-col justify-center gap-2 text-body">
            {card.steps.map((s, i) => (
              <div key={i} className="flex items-baseline justify-between gap-4">
                <dt className="text-text-mute">{s.label}</dt>
                <dd className="text-text">
                  <Ink v={s.value} />
                </dd>
              </div>
            ))}
            <div className="mt-2 flex items-baseline justify-between gap-4 rounded-inner bg-surface-2 px-3 py-2.5 font-display text-title font-bold">
              <dt>= Target</dt>
              <dd>
                <Ink v={card.result} />
              </dd>
            </div>
          </dl>
        </CardFrame>
      );
    case "kill_switch":
      return (
        <CardFrame>
          <CardHead label="The kill switch" />
          <div className="mt-4 flex flex-1 flex-col justify-center">
            <div className="rounded-inner bg-surface-2 p-4">
              <div className="font-display text-title font-bold">I&apos;m wrong if</div>
              <ul className="mt-2.5 flex flex-col gap-2 text-body leading-snug text-text-mute">
                {card.conditions.map((c, i) => (
                  <li key={i} className="flex gap-2">
                    <span aria-hidden className="mt-[0.6em] h-1 w-1 flex-none rounded-full bg-[var(--text-mute)]" />
                    <Ink v={c} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </CardFrame>
      );
    case "catalyst_timeline":
      return (
        <CardFrame>
          <CardHead label="Catalyst timeline" />
          <ol className="mt-4 flex flex-1 flex-col justify-center gap-4">
            {card.events.map((e, i) => (
              <li key={i} className={cn("flex items-start gap-3", e.past ? "text-text-mute" : "text-text")}>
                <span
                  aria-hidden
                  className={cn("mt-1.5 h-2 w-2 flex-none rounded-full border", e.past ? "border-border bg-transparent" : "border-[var(--ink)] bg-[var(--ink)]")}
                />
                <div>
                  <div className="num text-ticker">
                    {new Date(e.dateISO).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                    {e.past ? " · past" : ""}
                  </div>
                  <div className="mt-0.5 font-display text-body font-bold leading-snug tracking-tight">{e.label}</div>
                </div>
              </li>
            ))}
          </ol>
        </CardFrame>
      );
    case "checklist":
      return (
        <CardFrame>
          <CardHead label="Checklist" />
          <ul className="num mt-4 flex flex-1 flex-col justify-center gap-2 text-ticker">
            {card.rows.map((r, i) => (
              <li key={i} className="flex items-center gap-3">
                <span
                  aria-label={r.status}
                  className={cn(
                    "inline-flex h-4 w-4 flex-none items-center justify-center rounded-full border",
                    r.status === "done" && "border-[var(--ok)] text-[var(--ok)]",
                    r.status === "failed" && "border-[var(--error)] text-[var(--error)]",
                    r.status === "pending" && "border-border text-text-mute",
                  )}
                >
                  {r.status === "done" ? <Check size={10} strokeWidth={2.2} /> : r.status === "failed" ? <X size={10} strokeWidth={2.2} /> : <Minus size={10} strokeWidth={2.2} />}
                </span>
                <span className="text-text">
                  {r.label}
                  <InkTag ink={r.ink} />
                </span>
              </li>
            ))}
          </ul>
        </CardFrame>
      );
    case "figure":
      return (
        <CardFrame>
          <CardHead label={card.caption} />
          <div className="relative mt-3 flex-1 overflow-hidden rounded-inner bg-surface-2">
            {card.imageUrl ? (
              <Image src={mediaSrc(card.imageUrl)} alt={card.caption} fill sizes="480px" unoptimized className="object-contain" />
            ) : ticker ? (
              <div className="absolute inset-0 p-3">
                <TickerChart ticker={ticker} caption={card.caption} />
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="num text-ticker text-text-mute">Figure not available</span>
              </div>
            )}
          </div>
          <div className="mt-2 text-right">
            <span
              className={cn(
                "num inline-block rounded-chip border px-1 py-px text-ticker",
                card.source === "auto" ? "border-border text-text-mute" : "border-[var(--ink)] text-text",
              )}
            >
              {card.source === "auto" ? "Auto" : "Creator chart"}
            </span>
          </div>
        </CardFrame>
      );
    case "chart":
      return (
        <CardFrame>
          <CardHead label={card.caption || "The tape"} />
          <div className="mt-3 min-h-0 flex-1">
            {chartLive ? (
              <div className="h-full min-h-40">
                <TickerChart ticker={card.ticker} caption={card.caption} />
              </div>
            ) : (
              <div className="h-full min-h-40 rounded-inner bg-surface-2" />
            )}
          </div>
        </CardFrame>
      );
    case "steelman":
      return (
        <CardFrame>
          <CardHead label="The steelman" />
          <div className="mt-3 flex flex-1 flex-col justify-center gap-4">
            <div className="rounded-inner bg-surface-2 p-4">
              <div className="num text-ticker text-text-mute">The counterpoint</div>
              <p className="mt-1.5 font-display text-body italic leading-snug text-text-mute">&ldquo;{card.objection}&rdquo;</p>
            </div>
            <div>
              <div className="num text-ticker text-text-mute">The counter-counterpoint</div>
              <p className="mt-1.5 text-body leading-relaxed text-text">{card.answer}</p>
            </div>
          </div>
          <p className="num mt-4 text-ticker text-text-mute">
            The analyst chose to be challenged and answered on the record.
          </p>
        </CardFrame>
      );
    case "read":
      return (
        <CardFrame className="items-center justify-center text-center">
          <BookOpen size={20} strokeWidth={1.4} className="text-text-mute" aria-hidden />
          <h3 className="mt-3 font-display text-title font-bold leading-tight">
            Read the full report
          </h3>
          <p className="mt-2 max-w-[28ch] text-body text-text-mute">
            The thesis, the stance and the disclosure, on the report page. Nothing here is behind a
            paywall.
          </p>
          <Link href={card.href} className={buttonClass("ink", "md", "mt-4")}>
            Read the full report
          </Link>
        </CardFrame>
      );
    case "unlock":
      return (
        <CardFrame className="items-center justify-center text-center">
          <Lock size={20} strokeWidth={1.4} className="text-text-mute" aria-hidden />
          <h3 className="mt-3 font-display text-title font-bold leading-tight">
            Unlock the full stack
          </h3>
          <p className="mt-2 max-w-[28ch] text-body text-text-mute">
            {card.access === "subscribers"
              ? "Members of this analyst see every card and the written thesis."
              : "One-time unlock for every card and the written thesis."}
          </p>
          <Link href={card.href} className={buttonClass("ink", "md", "mt-4")}>
            {card.access === "paid" && card.price ? `Unlock · ${card.price}` : card.access === "paid" ? "Unlock" : "Become a member"}
          </Link>
        </CardFrame>
      );
  }
}

/** Sealed: blurred content and a lock mark. Never skipped. */
export function FeedCardView({
  card,
  ticker,
  onSealedTap,
  chartLive = false,
}: {
  card: FeedCard;
  ticker?: string | null;
  onSealedTap?: () => void;
  /** True when this card is the panel the reader is looking at. */
  chartLive?: boolean;
}) {
  if (card.kind !== "unlock" && card.kind !== "read" && card.locked) {
    return (
      <button
        type="button"
        onClick={onSealedTap}
        className="focus-ring relative block h-full w-full text-left"
        aria-label="Locked card. Opens the unlock card."
      >
        <div aria-hidden className="pointer-events-none h-full select-none blur-[6px]">
          <CardBody card={card} ticker={ticker} />
        </div>
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-panel bg-[color-mix(in_srgb,var(--paper)_35%,transparent)]">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--ink)] bg-surface">
            <Lock size={14} strokeWidth={1.6} />
          </span>
          <span className="num text-ticker text-text">Sealed · tap to unlock</span>
        </div>
      </button>
    );
  }
  return <CardBody card={card} ticker={ticker} chartLive={chartLive} />;
}
