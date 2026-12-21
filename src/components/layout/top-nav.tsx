"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Inbox, PenLine, Search } from "lucide-react";
import { cn } from "@/lib/design/cn";
import type { Profile } from "@/lib/types";
import { StoaLogo } from "@/components/brand/logo";
import { buttonClass } from "@/components/ui/button";
import { NavSearch } from "@/components/layout/nav-search";
import { LinkPending } from "@/components/layout/link-pending";
import { Avatar } from "@/components/ui/avatar";
import { CartTrigger } from "@/components/interest-cart/cart-trigger";
import { EtfNavPill } from "@/components/stoa-etf/nav-pill";

// Feed is the default landing page even though Today is listed first.
const DEFAULT_HREF = "/feed";

type NavItem = { key: string; href: string; label: string };
// The profile area is reached only through the avatar, never a nav item.
const ITEMS: NavItem[] = [
  { key: "today", href: "/home", label: "Today" },
  { key: "feed", href: DEFAULT_HREF, label: "Feed" },
  { key: "explore", href: "/explore", label: "Explore" },
  { key: "markets", href: "/markets", label: "Markets" },
];

/** With Communities on, it takes Explore's place in the nav. */
const COMMUNITIES_ITEM: NavItem = { key: "communities", href: "/communities", label: "Communities" };

function itemActive(pathname: string, item: NavItem) {
  if (item.href === DEFAULT_HREF) return pathname === DEFAULT_HREF || pathname === "/";
  return pathname.startsWith(item.href);
}

function AvatarCircle({ profile, className }: { profile: Profile; className?: string }) {
  return <Avatar src={profile.avatar_url} name={profile.display_name} size={30} className={className} />;
}

export function TopNav({
  profile,
  unreadCount = 0,
  communitiesOn = false,
}: {
  profile: Profile | null;
  unreadCount?: number;
  communitiesOn?: boolean;
}) {
  const pathname = usePathname();
  const isAnalyst = profile?.role === "analyst" || profile?.role === "admin";
  // The avatar is the single entry to the owner's profile area. It opens their
  // public storefront (/profile); accounts that never published have no public
  // page, so theirs opens on Library instead.
  const hasPublicProfile = isAnalyst;
  const avatarHref = hasPublicProfile ? "/profile" : "/saved";
  const items = communitiesOn ? ITEMS.map((i) => (i.key === "explore" ? COMMUNITIES_ITEM : i)) : ITEMS;
  const logoHref = profile ? DEFAULT_HREF : "/";

  return (
    <header className="header-elevate sticky top-0 z-40 border-b border-border bg-paper pt-[var(--safe-top)] gutter-x">
      <div className="mx-auto grid h-14 w-full min-w-0 max-w-[var(--w-wide)] grid-cols-[auto_minmax(0,1fr)] items-center gap-2 md:grid-cols-[1fr_auto_1fr] md:gap-4 lg:gap-6">
        {/* Wordmark with the Stoa ETF right beside it */}
        <div className="flex min-w-0 items-center gap-3">
          <Link href={logoHref} className="focus-ring shrink-0 rounded-button">
            <StoaLogo />
          </Link>
          <EtfNavPill className="hidden lg:inline-flex" />
        </div>

        {/* The destinations, centred in the bar */}
        <nav className="hidden items-center gap-1 md:flex">
          {items.map((item) => {
            const active = itemActive(pathname, item);
            return (
              <Link
                key={item.key}
                href={item.href}
                className={cn(
                  "focus-ring relative rounded-button px-3 py-2 text-body transition-colors",
                  active ? "text-text" : "text-text-mute hover:text-text",
                )}
              >
                {item.label}
                {active && <span aria-hidden className="absolute inset-x-3 -bottom-px h-[1.5px] bg-[var(--ink)]" />}
                <LinkPending />
              </Link>
            );
          })}
        </nav>

        {/* Desktop right cluster */}
        <div className="hidden items-center justify-self-end gap-3 md:flex">
          {/* The open search grows leftward over the bar, so the centred links never shift. */}
          <div className="relative h-[34px] w-[34px]">
            <div className="absolute right-0 top-0 z-10">
              <NavSearch />
            </div>
          </div>
          <CartTrigger />
          {profile ? (
            <>
              <Link href={isAnalyst ? "/studio/compose" : "/become-analyst"} className={buttonClass("ink", "sm")}>
                <PenLine size={15} />
                {isAnalyst ? "Compose" : "Become analyst"}
              </Link>
              <Link
                href="/inbox"
                aria-label="Notifications"
                className="focus-ring relative rounded-button p-2 text-text-mute hover:bg-surface-2 hover:text-text"
              >
                <Bell size={18} />
                {unreadCount > 0 && (
                  <span aria-hidden className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[var(--ink)]" />
                )}
              </Link>
              <Link
                href={avatarHref}
                aria-label="Your profile"
                className="focus-ring rounded-full"
              >
                <AvatarCircle profile={profile} />
              </Link>
            </>
          ) : (
            <>
              <Link href="/sign-in" className="focus-ring rounded-button px-3 py-1.5 text-body text-text-mute hover:text-text">
                Sign in
              </Link>
              <Link href="/sign-up" className={buttonClass("ink", "sm")}>
                Join Stoa
              </Link>
            </>
          )}
        </div>

        {/* Mobile right cluster. No hamburger: the four destinations live in
            the bottom bar, and Settings and Sign out live in the profile area's
            Account group, which the avatar leads to. */}
        <div className="flex min-w-0 shrink-0 items-center justify-self-end gap-0.5 md:hidden">
          <Link
            href="/search"
            aria-label="Search"
            className="focus-ring flex h-10 w-10 items-center justify-center rounded-button text-text-mute"
          >
            <Search size={19} strokeWidth={1.7} />
          </Link>
          <CartTrigger />
          {profile ? (
            <>
              <Link
                href={isAnalyst ? "/studio/compose" : "/become-analyst"}
                aria-label={isAnalyst ? "Compose" : "Become an analyst"}
                className="focus-ring flex h-10 w-10 items-center justify-center rounded-button text-text-mute"
              >
                <PenLine size={19} strokeWidth={1.7} />
              </Link>
              <Link
                href="/inbox"
                aria-label={unreadCount > 0 ? `Inbox, ${unreadCount} unread` : "Inbox"}
                className="focus-ring relative flex h-10 w-10 items-center justify-center rounded-button text-text-mute"
              >
                <Inbox size={19} strokeWidth={1.7} />
                {unreadCount > 0 && (
                  <span
                    aria-hidden
                    className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[var(--ink)] ring-2 ring-[var(--paper)]"
                  />
                )}
              </Link>
              <Link
                href={avatarHref}
                aria-label="Your profile and account"
                className="focus-ring ml-1 shrink-0 rounded-full"
              >
                <AvatarCircle profile={profile} />
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/sign-in"
                className="focus-ring rounded-button px-2 py-1.5 text-body text-text-mute"
              >
                Sign in
              </Link>
              <Link href="/sign-up" className={buttonClass("ink", "sm", "ml-1")}>
                Join
              </Link>
            </>
          )}
        </div>
      </div>

    </header>
  );
}
