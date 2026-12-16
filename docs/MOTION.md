# Stoa — Motion & Polish Spec

> **Updated 2026-09-27.** Grading is retired (2026-09-24): the seal, the lock ceremony, the
> Score Ring, HIT / MISS stamps and the Track Score odometer are deleted, and this document no
> longer specifies them. Nothing is graded, scored, locked or resolved; a publication may declare a
> stance (a ticker and long, short or hold), and publishing is one press with no ceremony. The
> motion laws below are unaffected by the move to Direction B (2026-09-27); the re-skin rule in
> Part B maps onto the tokens in `docs/DESIGN_LANGUAGE.md`.

### The go-live elevation pass. Extends `docs/FRONTEND.md` §1.5 — where they differ, this doc wins on motion; FRONTEND.md wins on everything else.

Three inputs are encoded here, so Claude Code doesn't need to re-derive them per session:
Emil Kowalski's motion system (his official `emil-design-eng` skill + animations.dev principles),
the UI/UX Pro Max audit workflow, and a safe-usage protocol for 21st.dev Magic MCP.

---

## PART A — MOTION SYSTEM (Emil-grade)

### A.1 Tokens — add to `globals.css`, use nothing else

```css
:root {
  /* Easing — custom curves; built-in CSS easings are too weak to feel intentional */
  --ease-out:     cubic-bezier(0.23, 1, 0.32, 1);    /* enters, reveals, releases */
  --ease-in-out:  cubic-bezier(0.77, 0, 0.175, 1);   /* on-screen movement, morphs */
  --ease-hover:   ease;                                /* color/border hover shifts only */
  --ease-drawer:  cubic-bezier(0.32, 0.72, 0, 1);     /* bottom sheets / drawers */
  /* Duration — everything under 300ms except the one long travel */
  --dur-1: 120ms;   /* exits, hovers, subsequent-in-group popovers */
  --dur-2: 180ms;   /* popovers, dropdowns, tab underline */
  --dur-3: 240ms;   /* modals, content fades, paywall lift */
  --dur-ceremony: 400ms;  /* the phone tab lens's travel. Name kept from the retired seal. */
}
```

### A.2 Laws (violations are bugs, not taste differences)

1. **Never `ease-in` for UI.** Starts slow, reads sluggish. Decision tree: entering/exiting →
   `--ease-out`; moving/morphing on screen → `--ease-in-out`; hover color/border → `--ease-hover`;
   constant motion (spinners, progress) → `linear`. Default → `--ease-out`.
2. **Animate `transform` and `opacity` only.** Never width/height/top/left/margin/padding.
   `filter: blur()` allowed only in the skeleton crossfade, ≤4px.
3. **Exits faster than enters.** Exit duration = one token step below the enter (enter `--dur-3`
   → exit `--dur-2`). Exits don't stagger.
4. **The frequency rule.** The more often a user sees an element, the less it should animate.
   Studio, Compose, nav, sidebar, filter chips, feed scrolling: zero entrance animation.
   Nothing in the product is ceremonial now that the seal is gone. If someone proposes
   animating something seen 50×/day, the answer is no.
5. **Enter distance is 4–8px, never 20+.** `y: 8px → 0` with opacity. No slide-ins from
   off-screen except drawers.
6. **Origin-aware popovers.** Everything that opens from a trigger scales from that trigger:
   `transform-origin` from Radix's `--radix-*-content-transform-origin` var. A fact-check
   popover grows out of the underlined claim, not from screen center.
7. **Press feedback on primary actions:** scale 1 → 0.97 on press, spring back on release
   (Motion: `whileTap={{scale:0.97}}`, stiffness 400, damping 25). Buttons only — never cards.
8. **Interruptible by default.** Use CSS transitions or Motion springs that retarget mid-flight;
   avoid fixed keyframe animations on anything interactive.
9. **`prefers-reduced-motion` is mandatory everywhere.** Reduced = instant state swap with a
   plain 80ms opacity fade. No exceptions, including toasts.
10. **No stagger-spam.** Stagger only genuinely related list items, groups of 3–7, 40ms steps,
    once per mount — never on scroll, never re-triggered by filtering.
11. **Scroll reveals: one sanctioned pattern, and only on editorial pages.** Timer-driven,
    observer-triggered "reveal on scroll" stays banned (it fires late in hidden tabs, ships blank
    sections to headless renderers, and re-plays). What is allowed is the landing page's
    **scrub-based** reveal: a CSS view-timeline animation (`animation-timeline: view()`) whose
    progress *is* the reader's scroll position, like a scrollbar, so it never triggers, never
    re-plays and never waits on a timer. Constraints: restrained (opacity plus a rise of 12px or
    less over the first ~35% of entry, no scale, no stagger); `transform` and `opacity` only;
    inside `@supports (animation-timeline: view())` so browsers without it simply show the content;
    and always inside `@media (prefers-reduced-motion: no-preference)` so reduced motion collapses
    it to nothing. Editorial and marketing surfaces only (the landing, a report's long read);
    never Studio, Compose, nav, sidebars, feeds or lists. Reference implementation:
    `.landing-reveal` in `src/app/globals.css`.

### A.3 Component-by-component

| Component | Motion | Duration / easing |
|---|---|---|
| **FactCheck popover** | Scale 0.96→1 + opacity from the claim's underline (origin-aware). **Group rule (Emil's tooltip pattern):** the first popover a reader opens animates; while the reader keeps hovering claim-to-claim within ~300ms gaps, subsequent popovers appear *instantly* — the reader is scanning, don't make them wait. Group resets after 1.5s idle. | enter `--dur-2`, exit `--dur-1`, in-group: 0ms |
| **DebateThread (mobile sheet)** | Use **Vaul** — gesture-driven, spring-based, interruptible, drag-to-dismiss. Desktop side panel: x 8px→0 + opacity. | Vaul defaults / `--dur-3` |
| **Toasts** | Use **Sonner**. Bottom-center desktop, bottom mobile. Default timings — don't restyle motion. | Sonner defaults |
| **Modals (archive, delete, leave)** | Overlay opacity 0→1; panel scale 0.98→1 + opacity, `--ease-out`. Exit reverse, faster. | enter `--dur-3`, exit `--dur-2` |
| **AppTabs shrink (phone)** | Scroll-linked, not triggered: the pill's `--shrink` (0 full, 1 at `scale(0.92)`, about its bottom edge) moves with the scroll, 64px of scroll for the whole range, down to shrink and up to open. The drawn value follows that target with a first-order lag (time constant 80ms), so a card snapping into place on the Feed still reads as a glide. Once the scroll has been still 140ms it settles to the nearer size (time constant 110ms), so it never rests halfway. Within 64px of the top it can be no smaller than the distance left, so the top is always full size. Written straight to the element each frame; no CSS transition, no React state. Any scroller at least half the screen tall drives it (main, the Feed, Today's columns). Reduced motion: never shrinks. The numbers live in `app-tabs.tsx` and `src/lib/nav/scroll-shrink.ts` (tested). | scroll-linked, 80ms follow / 140ms rest / 110ms settle |
| **AppTabs lens (phone)** | Travels to the tapped tab, stretching lengthways on the way; `transform` only; jumps under reduced motion. Documented under `AppTabs` in `docs/FRONTEND.md`. | `--dur-ceremony` `--ease-in-out` |
| **PaywallGate unlock** | The paid moment earns a small lift: scrim gradient fades out while revealed content rises y 8px→0. One-time per unlock. | `--dur-3` `--ease-out` |
| **FeedCard hover** | Border-color shift + translateY(-1px). **No scale, no shadow-grow** — scale on large surfaces reads cheap and shadows violate the elevation system. | `--dur-1` `--ease-hover` |
| **Dropdowns / role switcher / bell** | Scale 0.97→1 + opacity, origin at trigger edge. | `--dur-2` / `--dur-1` exit |
| **Tabs (My Reports)** | Shared underline slides between tabs, `--ease-in-out`. Panel content: plain 120ms opacity crossfade, no translate. | `--dur-2` |
| **Skeleton → content** | Crossfade with 2px blur→0 on incoming content. Skeletons never pop out. | `--dur-2` |
| **StatusChip change** | Old chip fades/scales out, new one in — never text morphing. | `--dur-1` out, `--dur-2` in |
| **Notifications list** | New unread item: single y 6px→0 + opacity on arrival. Existing items never re-animate. | `--dur-2` |
| **Feed clip progress** | Fill via `transform: scaleX` with `origin-left`. Never animate `width`. | driven by timeupdate |

### A.3b Micro-interactions (approved 2026-12-16)

Small replies to something the reader just did. Every one plays only after an action, never on
mount (`useChangeCount` in `src/components/motion/swap.tsx` makes that the default), and the global
reduced-motion rule turns each into an instant swap. The CSS lives under "Micro-interactions" at
the end of `src/app/globals.css`.

| Effect | Where | Piece |
|---|---|---|
| **Label swap**: the new label rises 4px into place | Follow / Following (analyst, ticker, sector, Feed), Copy / Copied | `<Swap>` |
| **Icon swap**: the new icon scales 0.6 to 1 | Save (report, Today row, Feed), Copy link to a check | `<Swap kind="icon">` |
| **Like pop**: one 1.22 scale pop, ink fill, no burst, nothing on unlike | Report, Feed and comment hearts | `<Swap kind="pop" play={liked}>` |
| **Rolling count**: only the changed digits roll, up or down | Like counts, follower count on a Feed card | `<RollingNumber>` |
| **Drawn check**: ink disc, the tick draws itself | Subscription confirmed (spend dialog), publication live (processing state) | `<DrawnCheck>` |
| **Checkbox tick** draws in from the corner | Every native checkbox (base layer in `globals.css`) | CSS only |
| **Error shake**: 4px sideways, once per failed try | Sign-in and sign-up errors | `.field-shake` |
| **Reveal**: 2px blur clears as results replace "Searching" | Nav search results | `.reveal-blur` |
| **Menus grow from their trigger** | Nav search results, sidebar menus (plus every existing `.menu-pop`) | `.menu-pop` + origin |
| **Arrow nudge**: 3px forward on hover | "See all", "The theme", "Open the publication" and other read-more links | `.more-arrow` |
| **Face stack** opens up on hover | Community page header (first five members) | `<AvatarStack>` |
| **Shimmer** across words waiting on real work | The active step while a video processes, "Searching" | `.text-shimmer` |
| **Word rise**, 40ms apart, once | The landing's "Think clearly. Invest better." only | `.word-rise` |
| **Letter dissolve** on clearing a search | Nav search clear button | `.letter-dissolve` |
| **Toast** "Link copied" (Sonner, default motion) | Share menu and Feed copy link | `toast()` |

Left out on purpose: confetti, 3D tilt, card-stack hover, gooey reveals and decorative shimmer.
They read as a game or a trading app, and several break laws 4 and 5.

### A.4 Explicitly do NOT animate

Live prices and % changes in the ticker strip (they update constantly — frequency rule; just swap,
tabular-nums prevents layout shift). Route/page transitions. Nav and sidebar (two named
exceptions, both asked for by name and documented under `AppTabs` in `docs/FRONTEND.md`: the
phone tab pill shrinks with the scroll, and its lens travels to the tapped tab). Filter chip
selection beyond the browser-default background transition. Feed cards mounting on scroll
(observer-triggered reveals of any kind; the scrub-based landing reveal in law 11 is the one
exception). Text content. Chart lines on every data refresh (animate once on first mount only).
The DisclosureBlock — it never moves, ever; stillness is part of its authority.

---

## PART B — MAGIC MCP PROTOCOL (21st.dev)

Magic MCP generates polished React components from prompts inside Cursor/Claude Code. Powerful,
and dangerous for exactly one reason: its output ships in default shadcn/Tailwind aesthetics —
the precise generic look our design system exists to avoid. Rules:

1. **Scaffold-only tool.** Use it for structure + interaction wiring on complex, undifferentiated
   chrome: the ⌘K command-palette search (creators + tickers), sortable data tables (per-report
   performance, subscriber list, payout history), settings forms, the Compose editor toolbar,
   pricing tier cards, date pickers.
2. **Mandatory re-skin pass before commit** — every Magic-generated component gets: fonts,
   colors and radii mapped to the project's tokens (`docs/DESIGN_LANGUAGE.md`: the five sizes,
   the colour tokens, radius by role, the shared primitives), all literal hex deleted; every `shadow-*` class removed; gradients removed; spacing snapped to the
   `--space-*` scale. A Magic component with a stray `shadow-lg` or a hard-coded hex in the diff
   fails review.
3. **Forbidden surfaces.** Magic never touches the trust surfaces: DisclosureBlock, the stance
   chips, EditedMarker, FactCheckLayer, PaywallGate. These are the product's identity and are
   hand-built to `docs/FRONTEND.md` Part 2. Scaffolding them from a
   component library would make the most differentiated screens look the most generic.
4. Setup lives in the IDE's MCP config with a 21st.dev API key — take the exact config block from
   21st.dev's install page for your Cursor/Claude Code version rather than copying a snippet
   that may have rotated.

---

## PART C — UI/UX PRO MAX PROTOCOL + GO-LIVE USER-ALIGNMENT AUDIT

### C.1 Safe usage on this repo

- **Allowed, encouraged:** domain searches as pre-PR checks —
  `search.py "animation accessibility z-index loading" --domain ux`,
  `--domain chart` before touching Recharts, `--stack nextjs` for framework guidance.
- **Banned on this repo:** the design-system generator with persist
  (`--design-system --persist`). It writes to `design-system/MASTER.md` — the exact file we
  rewrote — and will overwrite the design system with a fresh generic one. This is
  almost certainly how the repo got its original rogue spec. Add to AGENTS.md anti-patterns:
  "Running any design-system generator that persists output into this repo."

### C.2 The go-live audit — run per page, fix before launch

This is the "everything aligned for the user" check, as a concrete pass Claude Code executes
against every route in `docs/FRONTEND.md` Parts 3–6:

1. **3-second test:** screenshot the page cold. Can a stranger answer "where am I / what do I do
   here" from the screenshot alone? If the answer requires reading body copy, the hierarchy fails.
2. **One primary CTA:** exactly one primary button visible per screen (today filled `--ink`).
   Two = demotion bug.
3. **States matrix:** every route × {loading, empty, error, populated}. Any cell that renders a
   blank area, an unexplained spinner, or a raw error string fails. Empty states must contain a
   recovery action, not just a sentence.
4. **Copy echo:** the verb on the trigger is the verb in the confirmation ("Publish" → toast
   "Published"). Any "Submitted successfully" anywhere is a fail.
5. **Trust surface invariance:** the stance chips, DisclosureBlock and EditedMarker render
   complete at 360px width — nothing trust-critical truncated, collapsed, or hidden behind a tap
   on mobile.
6. **Touch targets ≥44px** on all mobile interactive elements, including fact-check underlines
   (the tap target is the whole line-height, not the 2px underline).
7. **Focus:** tab through every page; visible focus ring on every stop, logical order,
   modals trap focus, Escape closes popovers/sheets.
8. **Contrast re-verified against the page background** (today `--paper`, #FAF8F4), not white —
   muted text must still clear 4.5:1 where it carries meaning.
9. **Reduced-motion QA:** flip `prefers-reduced-motion` on and click through compose → publish →
   unlock. Everything must state-swap cleanly; a half-played transition is a fail.
10. **Numbers:** every price, %, and date renders in the mono face (today Plex Mono) with
    `font-variant-numeric: tabular-nums`. Any proportional-figure number in a column or ticker is a fail.
11. **Paywall integrity (security, not style):** view-source on a gated report as a logged-out
    user — full `body_markdown` must be absent from HTML and any serialized props. CSS-hidden
    content is a launch blocker. If this fails, the fix is the server-side entitlement gate —
    backend work (Cursor), not frontend.
12. **Dead-end sweep:** no screen may strand the user — every error and empty state links
    somewhere sensible; the 404 offers Explore and search.

Run order: audit the trust loop first (signup → verify → compose → publish → report page →
unlock), fix everything there to zero defects, then sweep the remaining routes. Perfection where
trust is judged; solid everywhere else.
