"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { cn } from "@/lib/design/cn";
import { toggleFollow } from "@/app/actions/social";
import { Avatar } from "@/components/ui/avatar";
import { Band } from "@/components/ui/band";
import { PageHead } from "@/components/ui/page-head";
import { coralPill } from "@/components/ui/chip";

export interface FollowCreator {
  id: string;
  href: string;
  name: string;
  initials: string;
  specialty: string;
  pubs: string;
}

type Tab = "creators" | "tickers" | "etfs" | "sectors";

/** Follow control with the grey-out-on-unfollow behaviour (row stays, greys). */
function FollowControl({ id, onUnfollow }: { id: string; onUnfollow: () => void }) {
  const [, start] = useTransition();
  return (
    <button
      type="button"
      onClick={() => {
        onUnfollow();
        start(async () => {
          await toggleFollow(id);
        });
      }}
      className="group/btn shrink-0 rounded-full border border-border-strong bg-surface px-3 py-1 text-ticker transition-colors hover:border-[var(--ink)]"
    >
      <span className="group-hover/btn:hidden">Following</span>
      <span className="hidden group-hover/btn:inline">Unfollow</span>
    </button>
  );
}

function CreatorRow({ c }: { c: FollowCreator }) {
  const [unfollowed, setUnfollowed] = useState(false);
  return (
    <div
      className={cn(
        "flex items-center gap-3.5 rounded-inner bg-surface-2 p-4 transition-opacity",
        unfollowed && "opacity-50",
      )}
    >
      <Avatar name={c.name} size={36} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2.5">
          <Link href={c.href} className="font-display text-title font-semibold tracking-tight hover:underline">
            {c.name}
          </Link>
        </div>
        <div className="num mt-1 text-ticker text-text-mute">{c.specialty}</div>
        <div className="num mt-1 text-ticker text-text-mute">{c.pubs}</div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <Link href={c.href} className={coralPill}>
          See their work
        </Link>
        {unfollowed ? (
          <span className="num text-ticker text-text-mute">Unfollowed</span>
        ) : (
          <FollowControl id={c.id} onUnfollow={() => setUnfollowed(true)} />
        )}
      </div>
    </div>
  );
}

function Placeholder({ label }: { label: string }) {
  return (
    <div className="flex h-40 items-center justify-center rounded-panel border border-dashed border-border">
      <p className="t-meta text-center">
        Following {label} is coming soon.
        <br />
        {label === "tickers" || label === "etfs"
          ? "Instrument follows aren't wired to the backend yet."
          : "Sector follows aren't wired to the backend yet."}
      </p>
    </div>
  );
}

export function FollowingView({ creators }: { creators: FollowCreator[] }) {
  const [tab, setTab] = useState<Tab>("creators");
  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "creators", label: "Creators", count: creators.length },
    { key: "tickers", label: "Tickers", count: 0 },
    { key: "etfs", label: "ETFs", count: 0 },
    { key: "sectors", label: "Sectors", count: 0 },
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageHead title="Following" sub="Creators, tickers, ETFs, and sectors you track." />

      <div className="border-b border-border">
        <div className="flex gap-8 overflow-x-auto">
          {tabs.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={cn(
                  "num relative whitespace-nowrap pb-3 text-ticker transition-colors",
                  active ? "text-text" : "text-text-mute hover:text-text",
                )}
              >
                {t.label} · {t.count}
                {active && <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 bg-[var(--ink)]" />}
              </button>
            );
          })}
        </div>
      </div>

      {tab === "creators" &&
        (creators.length === 0 ? (
          <p className="t-meta">You are not following anyone yet.</p>
        ) : (
          <Band title="Creators you follow" accent="follow" block className="band-flush">
            <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
              {creators.map((c) => (
                <CreatorRow key={c.id} c={c} />
              ))}
            </div>
          </Band>
        ))}
      {tab === "tickers" && <Placeholder label="tickers" />}
      {tab === "etfs" && <Placeholder label="etfs" />}
      {tab === "sectors" && <Placeholder label="sectors" />}
    </div>
  );
}
