"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bookmark, Lock, Search } from "lucide-react";
import { cn } from "@/lib/design/cn";
import { toggleSave } from "@/app/actions/social";
import { ThemeChip, TickerChip } from "@/components/ui/chip";
import { Avatar } from "@/components/ui/avatar";
import { Band } from "@/components/ui/band";
import { PageHead } from "@/components/ui/page-head";
import { coralPill } from "@/components/ui/chip";
import { labelCase } from "@/lib/design/label";
import { CartTap } from "@/components/interest-cart/cart-tap";

export interface LibraryItem {
  id: string;
  href: string;
  typeLabel: string;
  tag: string | null;
  tagIsTicker: boolean;
  badge: string;
  title: string;
  deck: string | null;
  analystName: string;
  analystInitials: string;
  analystHref: string;
  state: string;
  chipTone: "ink" | "outline";
  locked: boolean;
  sub: string | null;
  subHref: string | null;
  owned: boolean;
  saved: boolean;
  free: boolean;
}

type Filter = "all" | "owned" | "saved" | "free";
const CHIPS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "owned", label: "Owned" },
  { key: "saved", label: "Saved" },
  { key: "free", label: "Free" },
];

function Bmk({ id, saved }: { id: string; saved: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(saved);
  const [, start] = useTransition();
  return (
    <button
      type="button"
      aria-label={on ? "Unsave" : "Save"}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        setOn((v) => !v);
        start(async () => {
          await toggleSave(id);
          router.refresh();
        });
      }}
      className="shrink-0 text-text transition-opacity hover:opacity-60"
    >
      <Bookmark size={16} strokeWidth={1.4} fill={on ? "currentColor" : "none"} />
    </button>
  );
}

export function LibraryView({ items }: { items: LibraryItem[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      const passFilter =
        filter === "all" ||
        (filter === "owned" && it.owned) ||
        (filter === "saved" && it.saved) ||
        (filter === "free" && it.free);
      const passQuery =
        !q ||
        it.title.toLowerCase().includes(q) ||
        it.analystName.toLowerCase().includes(q) ||
        (it.tag ?? "").toLowerCase().includes(q);
      return passFilter && passQuery;
    });
  }, [items, filter, query]);

  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Library" sub="Everything you saved and everything you own. Saved pieces stay locked until you unlock them." />

      {/* Filters + search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex gap-2 overflow-x-auto">
          {CHIPS.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setFilter(c.key)}
              className={cn(
                "num shrink-0 rounded-full border px-4 py-1.5 text-ticker transition-colors",
                filter === c.key
                  ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]"
                  : "border-border text-text-mute hover:border-border-strong",
              )}
            >
              {c.label}
            </button>
          ))}
        </div>
        <div className="sm:ml-auto flex items-center gap-2.5 rounded-full border border-border bg-surface px-4 py-2 sm:w-64">
          <Search size={14} className="text-text-mute" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search your library"
            className="w-full bg-transparent text-body outline-none placeholder:text-text-mute"
          />
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="t-meta">Nothing here yet.</p>
      ) : (
        <Band title="Saved and owned" accent="Saved" block className="band-flush">
        <div className="mt-2 flex flex-col gap-3">
          {shown.map((it) => (
            <div
              key={it.id}
              className="rounded-inner bg-surface-2 p-5 md:grid md:grid-cols-[1fr_260px] md:items-center md:gap-8"
            >
              <Link href={it.href} className="block">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="num text-ticker text-text-mute">{labelCase(it.typeLabel)}</span>
                  {it.tag &&
                    (it.tagIsTicker ? <TickerChip ticker={it.tag} /> : <ThemeChip label={it.tag} />)}
                  <span className="num text-ticker text-text-mute">{labelCase(it.badge)}</span>
                </div>
                <h3 className="mt-3 max-w-[700px] font-display text-title font-semibold leading-snug tracking-tight">
                  {it.title}
                </h3>
                {it.deck && <p className="mt-1.5 max-w-[680px] text-body text-text-mute">{it.deck}</p>}
                <div className="mt-3.5 flex items-center gap-2.5">
                  <Avatar name={it.analystName} size="xs" />
                  <span className="text-body">{it.analystName}</span>
                </div>
              </Link>

              <div className="mt-4 flex items-center justify-between gap-3 md:mt-0 md:flex-col md:items-end md:gap-2">
                <div className="flex items-center gap-2.5 md:order-2 md:self-end">
                  {/* Beside the item's link, never inside it. */}
                  {it.tag && it.tagIsTicker ? <CartTap ticker={it.tag} from={it.href.startsWith("/report/") ? { id: it.href.slice(8), title: it.title, analyst: it.analystName } : null} /> : null}
                  <Bmk id={it.id} saved={it.saved} />
                  <span
                    className={cn(
                      "num flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-ticker",
                      it.chipTone === "ink"
                        ? "border border-border-strong text-text"
                        : "border border-border text-text-mute",
                    )}
                  >
                    {it.locked && <Lock size={10} strokeWidth={1.4} aria-hidden />}
                    {it.state}
                  </span>
                  <Link href={it.href} className={coralPill}>
                    {it.locked ? "Unlock" : "Read"}
                  </Link>
                </div>
                {it.sub &&
                  (it.subHref ? (
                    <Link
                      href={it.subHref}
                      className="num text-ticker text-text transition-colors hover:text-text-mute md:order-1 md:text-right"
                    >
                      {it.sub}
                    </Link>
                  ) : (
                    <span className="num text-ticker text-text-mute md:order-1 md:text-right">
                      {it.sub}
                    </span>
                  ))}
              </div>
            </div>
          ))}
        </div>
        </Band>
      )}
    </div>
  );
}
