"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/design/cn";
import { Avatar } from "@/components/ui/avatar";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { signOut } from "@/app/actions/auth";
import type { Profile } from "@/lib/types";
import { useInterestCart } from "@/components/interest-cart/gate";

/** A section page, or (Cart) the overlay that opens over the current page. */
type NavItem = { label: string; href: string; opensCart?: true };
type NavGroup = { key: string; label: string; analystOnly?: boolean; items: NavItem[] };

/**
 * One nav map for the whole private area, shared by the desktop rail and the
 * mobile group dropdowns. PUBLISHING is analyst-only; its sections all live
 * under /studio so the existing studio role gate keeps protecting them.
 */
const GROUPS: NavGroup[] = [
  {
    key: "reading",
    label: "Reading",
    items: [
      { label: "Library", href: "/saved" },
      { label: "Subscriptions", href: "/subscriptions" },
      { label: "Following", href: "/following" },
      // Not a page: the cart is one panel, opened over wherever you are.
      { label: "Cart", href: "", opensCart: true },
    ],
  },
  {
    key: "publishing",
    label: "Publishing",
    analystOnly: true,
    items: [
      { label: "Publications", href: "/studio" },
      { label: "Insights", href: "/studio/insights" },
      { label: "Audience", href: "/studio/audience" },
      { label: "Storefront", href: "/studio/branding" },
    ],
  },
  {
    key: "account",
    label: "Account",
    items: [
      { label: "Wallet", href: "/wallet" },
      { label: "Inbox", href: "/inbox" },
      { label: "Settings", href: "/settings" },
    ],
  },
];

function visibleGroups(isAnalyst: boolean) {
  return GROUPS.filter((g) => !g.analystOnly || isAnalyst);
}

/**
 * The active section is the one whose href is the LONGEST prefix of the current
 * path. That keeps /studio/audience on "Audience" rather than also lighting up
 * "Publications" (/studio), while /studio/compose still resolves to Publications.
 */
function activeHref(pathname: string, isAnalyst: boolean) {
  let best = "";
  for (const g of visibleGroups(isAnalyst)) {
    for (const it of g.items) {
      if (it.opensCart) continue;
      const matches = pathname === it.href || pathname.startsWith(it.href + "/");
      if (matches && it.href.length > best.length) best = it.href;
    }
  }
  return best;
}

export function PrivateSidebar({ profile }: { profile: Profile }) {
  const pathname = usePathname();
  const cart = useInterestCart();
  const isAnalyst = profile.role === "analyst" || profile.role === "admin";
  const active = activeHref(pathname, isAnalyst);
  const groups = visibleGroups(isAnalyst);

  return (
    <aside className="sticky top-[var(--nav-h)] hidden h-[calc(var(--app-h)-var(--nav-h))] w-60 shrink-0 flex-col border-r border-border bg-surface px-3 py-5 md:flex">
      {/* Identity header doubles as the way back to the storefront view, which is
          the profile area's default. Non-publishers have no public page. */}
      <Link
        href={isAnalyst ? "/profile" : "/saved"}
        aria-current={pathname === "/profile" ? "page" : undefined}
        className={cn(
          "focus-ring relative flex items-center gap-2.5 rounded-inner px-2 py-1.5",
          pathname === "/profile" ? "bg-surface-2" : "hover:bg-surface-2",
        )}
      >
        <Avatar src={profile.avatar_url} name={profile.display_name} size="sm" />
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-body font-medium text-text">{profile.display_name}</span>
          <span className="num truncate text-ticker text-text-mute">
            {isAnalyst ? "Your profile" : `@${profile.handle}`}
          </span>
        </span>
      </Link>

      <nav className="mt-5 flex flex-1 flex-col gap-5 overflow-y-auto">
        {groups.map((g) => (
          <div key={g.key} className="flex flex-col gap-0.5">
            <span className="t-meta px-3 pb-1">{g.label}</span>
            {g.items.map((it) => {
              if (it.opensCart) {
                // Only while the Interest Cart is on for this reader.
                if (!cart) return null;
                return (
                  <button
                    key="cart"
                    type="button"
                    onClick={cart.open}
                    aria-haspopup="dialog"
                    className="focus-ring rounded-button px-3 py-1.5 text-left text-body text-text-mute transition-colors hover:bg-surface-2 hover:text-text"
                  >
                    {it.label}
                  </button>
                );
              }
              const isActive = it.href === active;
              return (
                <Link
                  key={it.href}
                  href={it.href}
                  prefetch
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "relative rounded-button px-3 py-1.5 text-body transition-colors",
                    isActive
                      ? "font-medium text-text"
                      : "text-text-mute hover:bg-surface-2 hover:text-text",
                  )}
                >
                  {isActive && (
                    <span
                      aria-hidden
                      className="absolute inset-y-1 left-0 w-[3px] rounded-full bg-[var(--ink)]"
                    />
                  )}
                  {it.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Sign out is an exit, not a destination: quiet, below everything, hairline-separated. */}
      <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
        <ThemeToggle />
        <form action={signOut}>
          <button
            type="submit"
            className="focus-ring rounded-button px-2 py-1 text-body text-text-mute transition-colors hover:text-text"
          >
            Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}

/** Start a swipe this close to the left edge to pull the drawer out. */
const EDGE_PX = 28;
/** How far a swipe must travel, mostly sideways, to open or close it. */
const SWIPE_PX = 56;

/**
 * The private area on a phone: no second bar under the top nav. The same map
 * as the desktop rail lives in a drawer hidden off the left edge. A swipe from
 * the edge (or a tap on the slim handle there) pulls it out; a swipe back,
 * the backdrop, a link or Esc puts it away. Styled to the block rule.
 */
export function PrivateMobileNav({ profile }: { profile: Profile }) {
  const pathname = usePathname();
  const cart = useInterestCart();
  const isAnalyst = profile.role === "analyst" || profile.role === "admin";
  const active = activeHref(pathname, isAnalyst);
  const groups = visibleGroups(isAnalyst);
  // The layout persists across routes; tagging the open state with its path
  // closes the drawer on the next route during render, with no effect.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = useCallback((v: boolean) => setOpenOn(v ? pathname : null), [pathname]);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let start: { x: number; y: number; fromEdge: boolean } | null = null;
    const onStart = (e: TouchEvent) => {
      if (window.matchMedia("(min-width: 768px)").matches) return;
      const t = e.touches[0];
      start = { x: t.clientX, y: t.clientY, fromEdge: t.clientX <= EDGE_PX };
    };
    const onEnd = (e: TouchEvent) => {
      if (!start) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - start.x;
      const dy = Math.abs(t.clientY - start.y);
      if (!open && start.fromEdge && dx > SWIPE_PX && dx > dy * 1.5) setOpen(true);
      if (open && -dx > SWIPE_PX && -dx > dy * 1.5) setOpen(false);
      start = null;
    };
    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchend", onEnd);
    };
  }, [open, setOpen]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("a,button")?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open your menu"
        aria-expanded={open}
        className="focus-ring fixed left-0 top-1/2 z-30 flex h-16 w-5 -translate-y-1/2 items-center justify-start"
      >
        <span aria-hidden className="h-10 w-1 rounded-full bg-[var(--border-strong)]" />
      </button>

      <div
        aria-hidden
        onClick={() => setOpen(false)}
        className={cn(
          "fixed inset-0 z-[60] bg-black/40 motion-safe:transition-opacity motion-safe:duration-200",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Your menu"
        inert={!open}
        className={cn(
          "fixed inset-y-0 left-0 z-[61] flex w-[min(20rem,84vw)] flex-col border-r border-border border-t-[6px] border-t-[var(--coral)] bg-surface px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 shadow-xl motion-safe:transition-transform motion-safe:duration-200 motion-safe:ease-out",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <h2 className="px-2 font-display text-title font-semibold text-text">
          Your <span className="text-coral">space</span>
        </h2>
        <Link
          href={isAnalyst ? "/profile" : "/saved"}
          onClick={() => setOpen(false)}
          aria-current={pathname === "/profile" ? "page" : undefined}
          className={cn(
            "focus-ring mt-4 flex items-center gap-2.5 rounded-inner bg-surface-2 px-3 py-2.5",
          )}
        >
          <Avatar src={profile.avatar_url} name={profile.display_name} size="sm" />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-body font-medium text-text">{profile.display_name}</span>
            <span className="num truncate text-ticker text-text-mute">
              {isAnalyst ? "Your profile" : `@${profile.handle}`}
            </span>
          </span>
        </Link>

        <nav className="mt-5 flex flex-1 flex-col gap-5 overflow-y-auto">
          {groups.map((g) => (
            <div key={g.key} className="flex flex-col gap-0.5">
              <span className="t-meta px-3 pb-1">{g.label}</span>
              {g.items.map((it) => {
                if (it.opensCart) {
                  if (!cart) return null;
                  return (
                    <button
                      key="cart"
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => {
                        setOpen(false);
                        cart.open();
                      }}
                      className="focus-ring rounded-button px-3 py-2 text-left text-body text-text-mute hover:bg-surface-2 hover:text-text"
                    >
                      {it.label}
                    </button>
                  );
                }
                const isActive = it.href === active;
                return (
                  <Link
                    key={it.href}
                    href={it.href}
                    onClick={() => setOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={cn(
                      "focus-ring relative rounded-button px-3 py-2 text-body",
                      isActive ? "font-medium text-text" : "text-text-mute hover:bg-surface-2 hover:text-text",
                    )}
                  >
                    {isActive && (
                      <span aria-hidden className="absolute inset-y-1.5 left-0 w-[3px] rounded-full bg-[var(--ink)]" />
                    )}
                    {it.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="mt-4 flex items-center justify-between border-t border-border pt-4">
          <ThemeToggle />
          <form action={signOut}>
            <button
              type="submit"
              className="focus-ring rounded-button px-2 py-1 text-body text-text-mute hover:text-text"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
