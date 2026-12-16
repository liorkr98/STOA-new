# Stoa release, button QA, and speed plan

Baseline: production and `main` at `47cfe2c`, December 16, 2026. This is a staged
audit, not a sign-off that every button has passed. It separates live browser
checks, fixture checks, code findings, and what still needs an end-to-end run.

## 1. Communities release gate

**Keep the team allowlist for now.** A fresh visitor reached Today, Explore and
the public sign-up form, on desktop and phone. [The site-wide invite-only
PR](https://github.com/liorkr98/STOA-new/pull/144) is open and conflicts with
`main` in CI, the marketing layout, and top navigation. The current [Communities
gate](../src/lib/communities/access.ts) accepts signed-out requests when the flag
is `on`. Publishing now would expose the new directory and room previews to
visitors whom the site is meant to exclude.

1. Reconcile and land the invite-only change first. Keep both Communities nav
   states and the current search and account controls while resolving conflicts.
   Reconcile the invite migration numbering with the separate `0070` ticker index
   file, and check migration history before rerunning any live SQL.
2. Verify on staging with fresh visitor, existing reader, invite recipient,
   analyst, moderator, and subscriber sessions. Test email and OAuth, a used or
   expired invite, return to a direct link after login, and that site access
   requires a valid session. Verify actual route content, not HTTP status alone:
   the disabled `/communities` route returned HTTP 200 with a streamed not-found
   body and `noindex`.
3. Decide which links still intentionally open the Explore video wall. The
   Communities switch changes the desktop and mobile nav, but Feed's empty
   state, Today, Markets coverage links, the error page and the sitemap still
   reference `/explore`. Preserve ticker-filtered Explore destinations where
   people expect videos, rather than blindly redirecting them to Communities.
4. With the verified invite gate live, set the **production** Communities flag
   to `on` for existing and invited accounts and deploy current `main`. Verify
   the desktop nav, phone tab, directory, direct room links and permitted chat
   actions with a reader outside the team allowlist. Check that signed-out
   traffic is still gated. If those checks fail, restore the team allowlist
   on production and redeploy. Keep staging data and production access separate.

## 2. First fixes and open findings

- **Fixed: mobile chat attachment button.** Its visible `Attach` text was
  hidden on phones, leaving the paperclip unnamed. On the local Communities
  fixture, the accessible button count went from zero to one at 390 px. At
  390 px and 1440 px, keyboard Enter opened the menu, and adding and removing
  a ticker worked without posting a message. The fixture had no page errors.
- **Fixed: the closed ticker sheet loaded chart code.** Today loaded chart
  scripts even before the sheet opened. With the chart deferred, the same
  local Today fixture loaded no scripts containing the chart library until the
  sheet was tapped. The NVDA chart rendered with a stubbed successful response,
  Escape closed it, its full-page link still resolved to `/markets/NVDA`, and
  a stubbed AAPL service error rendered the expected message and could be
  dismissed. The local production build also deferred a 172,121-byte decoded
  chart chunk until the desktop ticker tap. This proves when the code loads,
  not a production latency saving.
- **Next: payout onboarding return.** The
  [PayPal handler](../src/app/api/creator/paypal/onboard/route.ts) returns to
  `/settings/payouts`; that route returned 404 in production. Trace onboarding
  with PayPal sandbox, then route the return to a real status screen and test
  cancel, success, and retry. The disabled Connect controls on wallet and
  subscriptions are separate scaffolding, not proof that onboarding works.
- **Next: misleading account controls.** Settings' privacy switch stores only
  local state in [PrivacyToggle](../src/components/settings/privacy-toggle.tsx).
  Wire persistence before presenting it as saved. Deactivate account is
  disabled, and Following tabs advertise ticker/ETF/sector views that are
  placeholders. Subscriptions' Manage links to the storefront; decide whether it
  needs a billing destination or a label that matches the destination. Check
  that the notebook's Compose action is not offered to readers who cannot enter
  Studio; `/studio/notebook` is referenced by invalidation but has no route.
- **Investigate: intermittent hydration and stale tabs.** One phone run through
  Today, Explore and sign-in recorded React error 418; fresh direct visits to
  Today, Explore, Markets, sign-in and sign-up did not reproduce it. Capture
  the route and component during client navigation before assigning a cause.
  Vercel also surfaced stale Server Action errors on `/` from an older
  deployment. Test long-open tabs and the installed PWA across a deployment
  before changing service-worker behavior.
- **Investigate: scheduled ticker refresh.** Vercel recorded a 300-second
  timeout on `/api/cron/refresh-ticker-metrics`. The handler allows up to 120
  batches and refreshes platform statistics afterward. Inspect production batch
  timings and progress before changing the schedule. Prefer a bounded,
  resumable job over extending its timeout; verify complete coverage and
  bounded provider traffic on staging.

## 3. Check every exposed action in batches

Build a CI browser suite from this inventory. Record **route, persona, viewport,
control, expected result, observed result, and evidence** for each action.
For buttons that change data, verify pending and repeat clicks, rejected
requests, success after reload, and the same action from an unauthorized
persona. Use fixtures for failure states and staging or sandbox for data writes.
Exercise keyboard focus, accessible name, Escape, focus return, and touch
targets. Do not equate opening a modal with completing the action.

| Surface | Actions and states to verify | Coverage at baseline |
| --- | --- | --- |
| Site chrome, landing, auth and invites | Brand, tabs, search, inbox, profile menu, cookie choices, legal links, sign-in/up/out, reset, OAuth, return URLs, invite mint/copy/revoke/redeem | Live desktop and mobile Today → Explore → sign-in navigation, email/Google rendered, public sign-up observed. Enrollment, login completion and invite operations not run. |
| Communities | Search, sort, tags, join/leave and rules, all channels, lounge access, send/edit/reply/attachments/reactions where available, pins and Best of, report, owner settings, mod queue, mute/remove, Guard hold/keep/hide | Disabled public route checked; fixture About, keyboard Attach, ticker add/remove checked. Persisted chat, permissions, creator and moderation flows need staging. |
| Feed and Explore | Swipe/select, play, mute, seek, captions, full screen, discuss and post, like/save/follow, share, filters and deep links, guest watch limit | Live route and Explore navigation checked. Playback providers, mobile gestures and persistent actions need staging. |
| Today, Markets and reports | Editorial links, filters, ticker and sector navigation, instrument sheet, chart ranges, follow, locked previews, purchases, cart and edit history | Live public route smoke; success and failure of the local ticker sheet checked. Live market data, paid states and account actions need staging. |
| Profile and account | Follow/unfollow, subscribe/cancel, share, filters, settings, preferences, wallet, export, notifications, mobile private nav | Source review only; exercise reader, analyst and subscriber profiles with persisted changes. |
| Compose and Studio | Back/next, draft resume, choose/upload/edit video, tags, type and optional blocks, fact-check, publish, edit/preview/delete, analytics and storefront | Compose unit tests cover step and draft logic. Need browser scenarios for each publication type, interrupted uploads and retry. Use a staging media library. |
| Billing, admin and installed PWA | PayPal connect/return and subscription lifecycle, admin approval/moderation, install, offline/reconnect, stale deployment | Payout return confirmed 404; URL and cache unit coverage is not end-to-end. Use PayPal sandbox and staging admin; validate iOS Safari and Android Chrome separately. |

## 4. Speed work in order

Take cold and warm runs with the same fixtures, region and viewport. Record
server call counts, bytes, p50/p75 time to usable content, and largest contentful
paint and interaction latency where measurable. Keep visitor caps, authorization,
content ordering and paid access unchanged. Require an improvement in the
targeted metric and no material regression when opening the deferred UI.

One signed-out production sample from the audit machine is diagnostic, not a
baseline percentile: Today took 0.23 s total, Markets 0.15 s, Feed 2.35 s and
Explore 1.55 s. Feed and Explore sent a first byte near 0.11 s. That gap measures
the rest of the streamed HTTP response, not playback or browser rendering.

1. **Feed and Explore:** reuse ranking's ticker sectors and current viewer's
   follows in publication assembly. Retain the requested-clip fallback outside
   the candidate pool. Expect one fewer sector lookup and one fewer follows
   lookup on a populated signed-in Feed request. Verify the three-clip guest
   cap, pinned `?at=` and timestamp links, ordering, and first playable clip.
   Then measure whether fetching media only for the selected clips further helps.
2. **Communities:** in the directory, run the membership query alongside
   discovery; fetch follows only for unfiltered For You. In rooms, omit
   teaser-only reads when the member view won't use them, and parallelize
   independent queries only after the access decision. Measure directory
   ready time and time to the first 50 chat messages per role.
3. **Today:** render the lead independently of sidebar quotes and personalized
   history. Target zero quote-provider calls on the lead's critical path.
   Never cache a personalized response as public. Verify an unavailable quote
   or history service cannot hide the lead.
4. **Markets:** measure cold browse bands independently of the shell. Don't
   wait on per-symbol quote retries for initial browse content. Measure the
   stance coverage scan and use bounded/paginated backend work if confirmed.
5. **Shared bundle:** keep the instrument chart deferred. Repeat the built
   fixture check on staging and track production initial JS alongside
   time from ticker tap to chart. Keep chart functionality on full Markets pages.
