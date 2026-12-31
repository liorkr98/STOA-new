# Changelog

What changed on the Stoa site, newest first. One entry per merged batch.

Each entry says what a visitor would notice and what needs Krisi's attention —
schema he has to add, decisions waiting on him, or things deliberately left
unfixed. This is a log, not documentation: for the product model see
`docs/PRODUCT_MODEL.md`, for design `docs/DESIGN_LANGUAGE.md`, and for the
backend handoff `docs/BACKEND_BRIEF.md`.

---

## 2026-12-31: Videos opened from Today never stop

Bar: some videos closed on the first scroll down, and a longer scroll closed after a few.

- A video opened from Today now carries on through every video on Today, wherever it sat in the
  feed. After the last one they start again. Only the reader closes it: the Today button, Back,
  Escape, or pulling down on the first video.
- "Who is posting today" does the same: after the last analyst it goes back to the first.
- A like, save or follow stays shown when the same video or analyst comes up again.

**For Krisi:** nothing to add.

---

## 2026-12-31: Today shows video first

Bar: video should be the main content, so videos get more exposure than briefs and theses.

- Today's feed opens with video and gives videos two places for every brief or thesis. Before, the
  lean towards video had no effect on posts older than two weeks, so the feed was mostly written.
- Briefs and theses are all still there, and fill the feed once the videos run out.

**For Krisi:** nothing to add.

---

## 2026-12-08: A cart reference opens the video, at the moment of the tap (behind FEATURE_INTEREST_CART)

Bar: the references should lead to the video he voted on, not just the platform.

- A tap made while a Stoa video is playing (the Feed, Today's stories, the report page's player)
  keeps the second it was made at. "Where you saw it" shows it ("0:06") and opens that video in
  the Feed, playing from that second (`/feed?at=<publication>&t=<seconds>`), as a YouTube
  reference opens YouTube at its second.
- A tap made on a publication without its video playing opens that video from the start. A
  written piece, which has no video, opens on its own page (the Feed sends it there).
- The Feed's `?at=` now always opens the requested publication: one older than its candidate
  pool is fetched on its own and put first, instead of the link landing somewhere else.

**For Krisi:** the draft `0068_interest_taps.sql` gains `publication_seconds` (site taps only,
never edited); the spec says how the reference is built.

---

## 2026-12-08: Every tap keeps what led to it (behind FEATURE_INTEREST_CART, not merged)

Built on the extension branch. Bar's ask: for every bull or bear, keep what led to it and be
able to see it.

- **A tap made on a publication keeps which one**, with its headline and analyst as they read
  at that moment: the Feed (each video's own publication, which the page address alone could not
  tell apart), the report page (its header and every `$TICKER` in the body), Today, Explore,
  profiles, search, Library, the Dispatch and the landing page. A tap made while signed out keeps
  it through sign-up.
- **"Where you saw it"** on each cart row now reads "On Stoa · Marcus Webb" over the headline,
  and opens that publication, video included. A tap beside a ticker alone (a Markets row, the
  screener) names the place ("Markets · NVDA") instead of showing a raw address. YouTube taps
  through the extension are unchanged: the video, opened at the second of the tap.
- Removed taps keep all of it.

**What needs Krisi:** the draft `0068_interest_taps.sql` gains `publication_id`,
`publication_title` and `publication_analyst` (site taps only, never edited, no foreign key so a
purged report cannot change a tap). Rehearsed in PGlite. `docs/backend/interest-cart.md` has
the columns and the rule.

---

## 2026-10-28: The Stoa extension for YouTube (behind FEATURE_INTEREST_CART, not merged)

**What a reader notices (with the extension installed and the cart open to them)**

- On a YouTube video, when a stock gets real airtime (45 seconds or more, or the speaker says
  outright to buy or avoid it), a small Stoa card slides in beside the video: the ticker, what
  the company is, the live price and today's move, and a bull and a bear with this week's
  counts. Quick picks the speaker takes a side on only join a quiet "In this video" line.
  Earnings calendars, passing examples, portfolio lists, sponsors and indexes never show.
- A tap shows "JPM added · interested" with Undo for two seconds and lands in the cart with
  the video, the channel and the moment. Left alone for eight seconds, the card folds into the
  line; a closed ticker never pops again in that video. Nothing shows in fullscreen.
- More info opens a narrow panel with a three-month line, two sentences on the company,
  market cap, P/E, 52-week range, next earnings and how many Stoa analysts cover it.
- The toolbar popup lists this week's top stocks, has Quiet mode, and opens the cart on Stoa.
- Signed out, taps still work; "4 stocks picked · Save to Stoa" opens sign-up, and they are
  saved after the reader signs in.

**Found and fixed while building:** YouTube now refuses its transcript panel's own request
unless it carries a token from YouTube's anti-abuse check, so reading it directly is not
possible; the extension opens the panel out of sight instead. Chrome before version 146 drops a
promise returned from a message listener, so the background answers through `sendResponse`.

**What needs Krisi:** `ANTHROPIC_API_KEY` in Vercel; the DRAFT `0070_video_ticker_index.sql`
(until then a temporary 30-day cache); pointing `/api/extension/taps` at the Supabase cart
store once 0068 is in, which retires the site's temporary bridge. Full list:
`docs/backend/interest-cart.md`, "The YouTube extension" and "What Krisi needs to do".

---

## 2026-10-26: Remove a ticker from the cart (behind FEATURE_INTEREST_CART)

**What a reader notices (cart on)**

- In the cart, each ticker in the current week has "Remove". It takes the whole ticker out of
  the week, both sides, at once, with "NVDA removed from this week" and Undo. Undo brings the
  row back exactly. Past weeks have no control: a closed week is a record.
- The count on the nav mark and the "1 ticker · 1 tap" line update immediately. Removing the
  last ticker shows the usual empty week. Tapping a removed ticker again the same week starts
  a fresh count.
- No way to flip a side or edit a count, by design: a reader who changes their mind taps the
  other side, and the week shows 1 bull / 1 bear.
- On a computer "Remove" appears when the row is hovered or focused; on a phone it is always
  there, with a full-size touch target.

**Data: soft delete.** Nothing is ever deleted. Removed taps are kept and marked (when, which
removal, why), so Undo can restore exactly them and any future all-readers total can leave them
out without losing the fact that a tap happened. The tap toast's existing Undo now works the
same way (it used to delete the tap).

**Found and fixed while testing:** the Undo toast appeared under the open panel's backdrop and
could not be clicked, and the panel's focus trap kept Tab away from it. The panel now has its
own toast area inside it.

**What needs Krisi:** the draft `0068_interest_taps.sql` now includes soft delete (removal
columns, `interest_cart_remove_ticker` / `interest_cart_undo_tap` / `interest_cart_restore`,
no delete grant, a trigger that lets an update touch only the removal columns, counts that skip
removed taps). Rehearsed in PGlite: 17 checks, including a past week refused, another
reader's taps untouchable, a tap's direction uneditable and deletes refused. The spec
(`docs/backend/interest-cart.md`) has a new section, "Removing a ticker: soft delete, never
hard delete". Review it before writing the Supabase store.

---

## 2026-10-18: Media links stop being public (security, ahead of the wall)

**Why:** an outside check found every clip downloadable with no account. Most live clips sit in
the `demo-clips` storage folder, which was public; Bunny clips were protected only by a
"sent from stoamarket.ai" header anyone can fake; and the database handed every clip's link to
anyone holding the site's public key. This batch is independent of the signed-out wall
(`FEATURE_GATED_SITE`): it is live for everyone, flag or no flag.

**What changed**

- Clip links (video, poster, preview, captions) are read with the server key and signed before
  they leave the server (`src/lib/media/sign.ts`, `withMedia` in `src/lib/db/video-clips.ts`).
  A link handed out works for four hours.
- Report images, card images, chart screenshots and diagrams are drawn through a Stoa address
  (`/m/<bucket>/<path>`) that answers with a link valid for four hours. Saved reports did not
  change: they keep the original address as an identifier (`mediaSrc` in
  `src/lib/media/storage-url.ts`).
- A shared report link's preview picture is now a generated card (headline, analyst, ticker,
  `/api/og/report`) instead of the first chart screenshot, which becomes private.
- The captions relay fetches only caption files from Stoa's own Bunny library, sends Stoa as
  the referrer the library requires, and is no longer cached publicly.
- Once this is live, `demo-clips`, `report-images` and `chart-snapshots` are switched to
  private. Avatars and covers stay public.

**What needs Krisi**

- **Apply `0069_clip_media_server_only.sql`** (after this batch is on main; safe before too).
  It removes the five link columns from what anonymous and signed-in readers can select.
  Rehearsed in PGlite.
- **Bunny token authentication. Owner: Krisi. Target: Friday 23 October 2026 (proposed;
  Krisi to confirm).** Until it is on, a Bunny clip's address can still be fetched
  directly by anyone who fakes the referrer, and **the signed-out wall saves almost no Bunny
  bandwidth**. Steps: switch on URL token authentication on the pull zone and embed token
  authentication on the Stream library, then set `BUNNY_CDN_TOKEN_KEY` and
  `BUNNY_EMBED_TOKEN_KEY` in Vercel and redeploy. Do it in one sitting: with the switch on and
  no key, every Bunny clip stops playing; with a key set and the switch off, check one clip
  plays on a preview deploy before production (the signed address carries the token in its
  path). `FEATURE_GATED_SITE` must not be switched on in production before this is done.
- **Anonymous read audit:** `docs/backend/anon-read-audit.md`. What a visitor with no account
  can read from every table, with what to tighten first (reader privacy on `profiles`, who read
  and liked what) and the database functions to check.

---

## 2026-10-13: The Interest Cart (built, shipped dark)

**Behind a flag, off in production**

- The whole cart sits behind `FEATURE_INTEREST_CART`, read in one place
  (`src/lib/flags/interest-cart.ts`). Unset or `off` (the production default): nothing of
  the cart mounts and every page draws exactly what it drew before. `allowlist:bar@stoamarket.ai`
  turns it on for that signed-in account only, on the real site. `on` is the launch setting.
  Set it in Vercel's environment variables; the allowlist lives there, not in the repository.
- Off means off in the browser too: the cart's code is in separate files the browser only
  fetches after the server says yes. What every reader does get is a small gate that asks once
  per page load.
- **At launch, delete the flag** (the module, the gate's server check, the `useCartEnabled`
  branches), `npm run test:cart-off` and `npm run check:cart-bundle`, and their CI steps, so
  none of it stays as dead code.

**What a reader notices once it is on**

- A small bull and bear beside tickers across Stoa: the Feed's stance card, Today, every
  Markets row, the instrument pages and Today's instrument sheet, Explore tiles, profiles, the
  report page and every `$TICKER` mention in a report body, search, Library, Watchlist, the
  screener, portfolio, polls, the landing page and the public Dispatch. Tapping one counts at
  once and shows "Added to your cart" with Undo.
- A mark in the top bar, the bull and bear together, with this week's tap count. It opens the
  Cart over the current page (a panel on a computer, a full sheet on a phone); Back closes it.
  My Stoa > Cart opens the same panel. Compose has none of this.
- The Cart lists the week's tickers, most-tapped first, the side with more taps drawn larger
  and a tie at equal size; never a "+12" or a "-2". Each row shows the company, how the price
  moved that week, and links to the ticker and its coverage. Older weeks stay a tap away. It
  starts fresh every Monday, in the reader's own time zone.
- Signed out, a tap leads to sign-up and is added once the person is in, exactly once.
- Stances and the report's claim vote bar are drawn in ink while the cart is on, so the
  animals are the only green and red beside a ticker. With the flag off they keep their green
  and red.

**Fixed in passing**

- Company names in the cart came with a stray trailing " -" from the ticker table; they go
  through the same clean-up the Markets pages use.

**Still temporary**

- Taps live in the reader's browser (`TemporaryLocalCartStore`), keyed by account, until the
  table exists. They do not follow someone to another device yet.

**Verified, and what was not**

- The held-tap replay was first verified by giving the browser an existing demo account's
  session, which reloaded the page and hid a bug. Bar's real sign-up run (2026-10-18) found it.

**Fixes from the real sign-up run (2026-10-18)**

- After signing up, the cart stayed signed out (grey mark, no toast, "Join Stoa to start a
  cart") until a reload. Sign-up sets the session on the server and the browser's copy of the
  sign-in library is never told, so the cart now re-reads the session on every page change.
  The toast fires as the reader lands. `npm run test:cart` covers it without a reload, and a
  browser run (tap on the landing page, new account, skip onboarding, check the cart, no
  reload) passed at 1440 and 390 and failed as Bar saw it on the old code.
- A tap on the landing page returned the new member to Today, because the landing page sends
  every signed-in visitor there. It now returns them to that ticker's page, where the tap shows.
- On the landing page the lead's bull and bear sat under the glimpse's fade. Only the headline
  list fades now (cart on; with it off the page is unchanged).
- The empty-week nav mark read as one grey blob. The two animals now stand apart in grey; the
  coloured mark with a count is unchanged.

**What needs Krisi**

- `supabase/migrations/0068_interest_taps.sql` (headed DRAFT - DO NOT APPLY; nothing was run
  against the live database). Spec: `docs/backend/interest-cart.md`. **It can be applied while
  the UI is dark:** the table, its policies and its functions go live empty and wait; nothing
  writes to them until the Supabase adapter is swapped in and the flag is on.
- Add the cart's RLS cases to `npm run test:rls` once it is applied.
- Write the Supabase adapter (`SupabaseCartStore` in `src/lib/db/`) and swap it into
  `cartStore()`. Decide whether to import the temporary browser taps on first sign-in.
- Decide retention for raw taps, and the fixed time zone for the future anonymised cross-user
  total, before the extension ships.
- Set `FEATURE_INTEREST_CART=allowlist:bar@stoamarket.ai` in Vercel production when Bar wants
  to try it live.

**Open for Bar**

- Following's Tickers, ETFs and Sectors tabs are a placeholder that says instrument follows
  "aren't wired to the backend yet". They have been since migration 0052. There is no ticker
  list there to carry the control; building it is a separate change.
- `/dashboard`, `/watchlist`, `/portfolio` and `/screener` are reachable only by typing the
  address (the dashboard links to the next two, and nothing links to the dashboard or the
  screener). The control is on Watchlist, the screener and portfolio as asked; not on the
  dashboard.
- `DispatchStoryList` and `DispatchWire` are not rendered anywhere (dead code).
- The light animal colours are one step deeper than asked (`#3E9D6F` / `#E86060` rather than
  `#3E9E70` / `#E86262`): measured, the requested pair reach 2.99 / 2.98 on the grey well. The
  well token is `#F2F3F5`, not `#F3F3F3`; both were measured.
- In a report body the inline bull and bear have a hit area 44px wide but one line tall, so a
  tap on the line above or below still reaches the words there.
- On the smallest Explore tiles the white pill carrying the bull and bear takes a fair share
  of the picture.

---

## 2026-10-07: What a visitor sees before they have an account

**What a visitor notices**

- The Feed opens without an account. A visitor watches the first three
  videos; scrolling on (or letting the third play through) brings a card
  that says "Join Stoa to keep watching." with Join Stoa and Log in. The
  page only ever holds those three videos.
- Joining or logging in from that card comes back to the Feed, after the
  terms page and the interests step if the account still owes them.
- Today, signed out: the lead, Worth your next minute (the same for
  everyone, with a line inviting them to join), Worth reading, the wire and
  the rail. The row of faces is not shown to visitors, and the rail's
  Memberships, Following and Your tickers keep asking them to sign in.
- Today, signed in: the row of faces shows the analysts you follow or pay
  and whoever posted on your tickers and sectors. Worth your next minute is
  your video shelf and Your desk your reading shelf, both picked from what
  you follow and what you watched, liked, saved or bought, leaving out what
  you have already seen. With nothing to go on, Worth your next minute is
  the general version and Your desk is not drawn.
- The landing line now reads "Watch a few videos free, then join to keep
  watching."

**Fixed in passing**

- Sign-in and sign-up ignored where the person had come from, so the
  Feed's old redirect to sign-in always ended on Today.
- Google sign-in and the confirmation email skipped the terms page and the
  interests step whenever they carried a destination, which they always
  did. They now go through the same steps as a password sign-in.
- A Feed link to a specific publication that ranked below the cut opened
  on a different video; it now leads.

**What needs Krisi**

- Nothing to apply: no migration. Reading a person's own watch history uses
  the service key (`src/lib/db/history.ts`), because the view and engagement
  tables have no policy letting a person read their own rows.
- Neither table has an index on the viewer, so that read scans the last 60
  days of a partition. Fine at today's volume; an index on
  `engagement_events (actor_id, created_at)` and
  `video_view_events (viewer_id, created_at)` would be the fix later.
- Opening a written piece is not recorded anywhere, so "what you read"
  counts only likes, saves and purchases.

---

## 2026-09-28: The Feed in Direction B

The last surface in the new design. The picture fills the screen and
everything else sits small and light on it.

**What a visitor notices**

- Near the top, the stance is a small paper card on the picture: the
  ticker chip and ▲ Long in green, ▼ Short in red, or Hold in grey. A
  ticker with no stance shows its sector beside it; a piece with no ticker
  shows its theme or sector. There is never an empty card. It stays paper in
  dark mode, so it can never be mistaken for the chips the clips carry in
  their own picture.
- Above it, on a phone, the dateline: trending or new, the type, the date
  and the length, with the sound button at the right. On desktop the
  dateline is the strip above the frame, as before.
- At the bottom: the headline in large type, the analyst's round face, name,
  follower count and the coral Follow (the count moves when you follow),
  then the progress bar, then like, discuss, save and share with the card
  counter at the right end.
- The darkening behind the words is sized to the words, strong enough to
  read on a white frame and never reaching the middle of the picture, so
  the analyst's face is not dimmed.
- On an evidence card, the headline and the card counter now sit on the
  page beneath the card, and nothing covers the bottom of the card.
- The analyst's own captions and cards placed near the top or bottom of the
  video now sit just inside the Feed's words and buttons instead of under
  them.
- In the Explore player and the stories, nothing sits under the iPhone's
  notch or home bar, and Explore's back button no longer covers the date.

**Bugs found and fixed on the way**

- A locked card placed as a video overlay was drawn sealed, but its words
  were sent to every reader's browser in the page data, on the Feed and on
  the publication page. They are now removed on the server. Only one live
  publication had one, an archived test piece.
- After a short scroll that sprang back (any wheel or trackpad movement
  under half the screen in Chrome, or a slow half swipe on a phone), the
  Feed thought it had moved on: the next clip played off screen while the
  one in view sat paused. It now stays with the clip in view.
- The progress bar over videos was drawn near-black in dark mode, on every
  surface that shows it. It is always white now.
- Where a stand-in demo clip plays for a publication whose own video cannot
  play, dragging the progress bar past the demo clip's real length sent it
  back to the start.

**Checked and unchanged**

- Scrolling between publications and sideways through evidence cards, each
  pinned to its own direction, by real touch on a phone and by wheel, keys
  and mouse on desktop, in Chrome and Safari's engine; a vertical swipe
  starting on a card, the stance card or the headline still moves the Feed.
- Autoplay muted on arrival and pausing on leaving, tap to pause, the sound
  button, dragging the progress bar, trims, sealed locked cards (in the
  cards and in the overlay), the closing card's real links, the tab bar
  shrinking on scroll with the video running underneath it, and the stories
  overlay signed in and signed out.

**The "Path to target" card is retired (decided by Bar)**

- It ended in a price target ("= Target $130"), and targets went with
  grading, so Compose no longer offers it, by intent or by shape. Nothing
  else in Compose, including the assistant, could make one.
- Work already published keeps it exactly as the analyst wrote it, in the
  Feed, on the publication page and in Compose, where it still opens and
  edits. It is never removed from a published piece.
- 103 live publications carry one (and 163 archived ones), all on the
  seeded demo accounts; no real analyst has published one. (An earlier
  count of nine came from a sample capped at 1,000 cards.)

**Reads oddly, for Bar to decide**

- The 103 demo publications above still show a price target on the live
  site. Taking the card off demo content is a data clean-up, not done here.
- On a publication with a stance, the ticker now appears once, on the card;
  it is no longer in the dateline.

**What needs Krisi**

- Nothing.

---

## 2026-09-28: One back swipe, and a bar that moves with the scroll

**What caused the two swipes**

- On an iPhone, a site added to the home screen gets iOS's own back swipe:
  the smooth one, where the previous page slides in under the finger. It
  runs from the edge the phone's language starts from, so on a Hebrew
  iPhone it goes right to left, like every other app on that phone. The
  last batch's note that "iOS gives an installed app no back gesture" was
  wrong for a Hebrew iPhone: the gesture was there, on the other side.
- The small arrow going left to right was Stoa's own, added in the last
  batch. Stoa's code does nothing at all on a right-to-left swipe (checked
  on every screen).

**What a visitor notices**

- There is one back swipe: the phone's. Stoa's arrow gesture is gone. On an
  English iPhone the phone's swipe runs left to right, and Stoa's would have
  sat on top of it and gone back twice.
- Swiping back lands where the on-screen Back would, everywhere: Today, the
  Feed, Explore and its videos, Markets and instrument pages, profiles,
  publications, Compose, Studio's pages, the account pages and Settings, and
  the stories overlay.
- Swiping back out of Compose saves the draft on the way out, the way
  "Save and leave" does. The phone's swipe cannot be held for the "unsaved
  changes" question, because the previous page is already showing by the
  time Stoa hears of it.
- In the stories overlay, a swipe that starts at either edge is left to the
  phone, so it closes the overlay and never also changes analyst.
- The bottom bar now shrinks on the Feed too. It used to watch only the
  page, and the Feed scrolls inside its own panel.
- The bar no longer snaps between two sizes. It shrinks and grows with the
  scroll as it happens, a few frames behind, and settles gently to the
  nearer size once the scroll stops. The top of a page is always full size.

**What cannot be done**

- A website cannot turn off, flip or replace the phone's back swipe, and
  cannot copy its feel: the phone shows a picture of the previous page
  under the finger, which a page cannot draw. So on a Hebrew iPhone back
  is right to left and stays that way.
- On the first screen the app opens on there is nothing behind it, so a
  swipe does nothing there. The tab bar is the way out. (The removed
  gesture used to send you to Today from there.)
- Editing a live publication: an unsaved edit is lost if you swipe out,
  because saving it files a public EDITED marker that only the creator's
  own Save may file. Compose's own Back still asks first.
- Studio's Earnings page has no link to it anywhere in the app.

**What needs Krisi**

- Nothing.

---

## 2026-09-27: The profile as a storefront, and swipe-back

A profile used to be built around a track record. That is gone and nothing
replaces it: the page is now a storefront, and the case for subscribing is
the work itself.

**What a visitor notices on a profile**

- A large round face, the name at display size, one line on what the
  analyst covers, the bio, and a quiet line: `@handle · followers ·
  members` (members only when the analyst turned it on).
- Subscribe is the one coral button; Follow and Share are outlined. Someone
  who already subscribes sees "Subscribed" instead. The analyst's own view
  shows Share and a link to the Storefront editor.
- The latest publication leads (or the pinned one), whatever its form: a
  picture beside the headline and stance for a video, the headline alone
  for a written piece. It used to prefer the newest video.
- Then everything else as a grid: videos as picture tiles with their real
  thumbnails, written pieces as type-only cards with no picture area. Once
  there are six or more pieces, two quiet menus narrow it by subject or by
  type. 24 at a time with Show more.
- A new analyst with one or two pieces gets exactly that: the lead, and at
  most one tile. No empty panels.
- Dropped: the "Most watched" row, the view count on every piece, the join
  year, and the phone's sticky Subscribe bar.
- The Storefront editor's preview now shows this hero instead of an old
  header with a cover banner, and no longer claims pricing appears below it.

**What an analyst notices in the Storefront editor**

- It offers only what the storefront shows. Three tabs: Profile (identity,
  shown with a link to Settings; the pinned publication; the member count
  switch; the share image), Style (headline face and paper texture), and
  Pricing & tiers.
- Gone: specialties, featured tickers, social links, section order and extra
  sections, colour themes, the accent colour, report layouts, and the AI
  brand analyzer. None of them appeared on the page. The analyzer charged
  credits for suggestions that were mostly for specialties and social links,
  and its Apply did nothing for the headline and bio.
- Onboarding no longer asks for a banner style, and its preview is the real
  storefront hero.
- The cover image is now called the share image: it is what a shared link
  to the profile shows. The storefront draws no banner.

**What a visitor notices about going back**

- In the app added to an iPhone home screen, swiping from the left edge now
  goes back, with a small arrow following the finger. iOS gives an
  installed app no back gesture of its own, which is why swiping back from a
  publication opened on Today did nothing. In a browser tab nothing changes:
  the browser's own gesture was never blocked there.
- An edge swipe in the stories overlay closes it rather than jumping to the
  previous analyst.
- Back from a video opened on Explore returns to Explore. It used to skip
  Explore and leave for the page before it.
- Compose's Back returns to the page Compose was opened from. It always went
  to Studio.

**Found and fixed on the way**

- The profile's sticky Subscribe bar on phones sat behind the floating tab
  bar; only a sliver of coral showed.
- The profile only ever loaded an analyst's 50 most recently started pieces,
  ordered by when the draft was started rather than when it was published.
- The audience line said "214 MEMBERS" in capitals.
- Explore's Ticker and Sector buttons each showed two arrows.
- The in-app Back helper read a counter the App Router never writes, so it
  always thought nothing was behind the page (the Compose bug above). Its
  test now runs in CI (approved by Bar).
- The Storefront editor's tab row had squashed to zero height on a desktop,
  so Style and Pricing could not be reached there.
- The Storefront style panel said "Saved" in the price green and warned in
  the price red; onboarding's handle check used the price red for a cross.

**Left for a decision**

- Today shows a seeded one-word beat (`profile_config.specialty`) under
  each face, which 40 of 43 analysts have and none can edit; the profile
  shows their headline. The two can describe the same person differently.
- Onboarding never asks what an analyst covers, so a new storefront reads
  "Independent analyst on Stoa" until they add a headline in Settings.
- The AI credit price list still carries an entry for the removed analyzer.
- The Feed's full-width card track is the one screen where a sideways
  scroller covers the left edge. On Android the system back gesture is
  unaffected; on a Chrome setup whose back is a sideways overscroll it would
  catch it. Left as is.
- The private area's phone menu still has a hairline under it (old system).

**What needs Krisi**

- Nothing: no migrations, no backend changes.

---

## 2026-09-27: The publication page in Direction B

The page where a reader decides whether to pay, rebuilt in the new design.
A publication's stance is a ticker and a direction; there is no call block.

**What a visitor notices**

- A large display headline, the standfirst, then a byline with the
  analyst's round face, name, date, reading time and views, the Edited
  marker when the piece was changed, and Follow.
- The video beside the text on a desktop (unchanged: it stays in view while
  the text scrolls) and under the byline on a phone (unchanged: once it is
  playing and scrolled away it shrinks to a corner). Still plays only on a
  press; nothing downloads before. The poster now shows an empty scrub bar.
- The stance as two quiet chips (ticker, direction), with like, save and
  share on the same line.
- The body at the reading size. Figures written one after another show as a
  row of large numbers. A quote shows as a pull quote behind a coral bar.
  Evidence cards sit between paragraphs rather than in a strip above the
  text; a card the analyst placed in the text shows where they put it.
- A locked piece now visibly continues: the page fades into a panel that
  says "The rest is for subscribers." (or the price), how many minutes are
  left, and the offer. Signed-out readers see the real price on the button
  and come back to the piece after signing in.
- The disclosure and "not financial advice" panels are soft grey wells in
  place of the heavy black double border. Same fixed rows, still always
  open, still never branded.
- The discussion has a proper heading; the Author tag is a solid ink pill.
- Compose's disclosure panel on the publish screen is the same grey well
  as the published one, so the analyst fills in what readers will see.
- A fixture at `/dev/report` shows every block, with flags for the locked,
  paid, no-stance and no-clip states.

**Found and fixed on the way**

- Cards an analyst placed inside a thesis showed "Card no longer in the
  deck" to every reader: the page never gave the text the card list.
- Locked cards were inverted. Everyone who could read the piece (free
  pieces, subscribers, buyers, the author) saw them sealed; the readers who
  could not read never saw the seal at all. Now entitled readers get them
  open and everyone else a sealed shell, sent without its contents.
- Figure notes were always green, so "-3 weeks" read as a gain. They are
  plain words now (green and red are for direction and price).
- Hebrew bodies read indented on the right: the reader removed the editor's
  gutter on the left side only.
- The video's side bands turned light grey in dark mode. They are black.
- A development warning from the fact-check highlighter (it tore down its
  popovers mid-render).

**Choices made**

- The locked fade is drawn from filler words blurred past reading, never
  from the body, because a gated reader's page is built without the body.
  The reading time is counted on the server and only the number leaves.
- Follow is a coral outline, not a fill, on a locked piece, so Subscribe is
  the one coral fill in view. A one-off unlock is ink on its own and ghost
  beside Subscribe.
- `PaywallGate` is deleted; `ReportGate` replaced it.

**What needs Krisi**

- Nothing in the schema. The seal shells and gated reading time use the
  service key on the server, as other reads already do.
- Content, not code: about 170 demo publications say "the target is stated
  in the call block above", about 330 mention a horizon, and many carry
  "LONG X · 30-day horizon. [Demo call]" lines. They now read as references
  to something that is not on the page. Rewrite or retire the seed.

## 2026-09-27: Today's faces open as stories

Tapping a face in Today's row used to take you to that analyst's profile.
It now opens their recent work over Today and plays it straight through, the
way stories work.

**What a visitor notices**

- Tap a face and their recent work opens on top of Today, one piece at a
  time, in the same player as the Feed (the chips, the scrub bar, like,
  discuss, save, share, follow, the evidence cards). Today stays exactly
  where it was underneath.
- Swipe up or down (or scroll, or the arrow keys) to move through that
  analyst's pieces. Swipe sideways (or left and right arrows, or the named
  buttons beside the video on a desktop) to go to the next or previous
  analyst. When a video ends the next piece starts; after an analyst's last
  piece the next analyst starts; after the last analyst it closes.
- A row of thin segments at the top shows how many pieces the analyst has
  and which one is playing, with "2 of 5" beside their name.
- Close with the X, by pulling down from the first piece, with Escape, or
  with the browser's Back button. All four land you back on Today at the
  same spot.
- Sound always starts off, even if you turned it on in the Feed.
- An analyst who wrote rather than filmed still opens: their pieces show as
  readable cards (type, date, headline, summary, Read the piece).
- Signed out, videos show their picture and a "Sign in to watch" button,
  because watching needs an account everywhere the Feed player runs. Written
  pieces read normally.
- The coral ring works the way stories do: it stays on an analyst, through
  reloads and later visits, until you have watched them through (reached
  their last piece), then clears and comes back only when they post again.
  Previously it reset on every visit. Still remembered by your browser only;
  a browser's first visit rings nobody, so you are not greeted by a ring on
  everyone for everything they ever posted.

**Choices made**

- Written work is shown as readable cards rather than leaving those analysts
  out of the row: the row is "who posted", and hiding people for writing
  instead of filming would make it quietly wrong.
- Evidence cards move by their arrows and the page counter inside the
  overlay, not by a sideways swipe, since sideways now means the next
  analyst.
- Written pieces do not move on by themselves; a reader decides when they
  have finished reading.

**Found and fixed on the way**

- A finished clip whose stored length disagreed with the real file never
  counted as finished (the progress bar only reached halfway before the
  video looped). The check now also treats the video jumping back to its
  start on its own as finished.
- The Feed player logged every view as "feed", including views inside
  Explore's overlay, so Explore's watching was counted as the Feed's. Hosts
  now name themselves: Explore's overlay logs as "explore", Today's faces as
  "today". Nothing reads this label yet, so no number changes today.

**What needs Krisi**

No migration, no dashboard change. Views from the overlay arrive in the
existing engagement and video-view tables with the surface "today".

Seen, not fixed: most live clips store a subtitle address at Bunny
(`captions/en.vtt`) that Bunny answers with "not found", so no subtitles show
on those clips in the Feed or here. Worth checking whether Bunny's automatic
captions are switched on for the library, or whether the stored address is
wrong.

---

## 2026-09-27 — Today rebuilt in Direction B

Today is the first page rebuilt on the new design system. The broadsheet
(the letterspaced STOA nameplate, dashed rules, square pictures, the
12-column grid, small capital labels) is gone.

**What a visitor notices**

- A big "Today." at the top and a plain dateline: "Sunday 27 September ·
  14 new publications" (or "Nothing new yet today").
- The lead split in two: a large 4:5 picture with a white play button
  beside the headline, the analyst's face and name, and the stance (the
  ticker and long or short, or the theme when there is no ticker). On a
  phone it stacks, picture first. A lead with no video has no picture
  frame at all.
- A row of faces: the analysts who posted today, with their beat under
  their name. A coral ring marks anyone who has posted since you last
  looked (remembered by your browser). On a quiet day the row shows the
  most recent posters as "Recently posted" instead.
- "Worth your next minute": four videos as square pictures with their
  length, two across on a phone.
- Then Your desk (six from the people you follow or support), More on the
  lead's theme, Worth reading (the written pieces) and Market news. A
  section with nothing in it is hidden, heading and all.
- The lists rail keeps all its lists: small faces, ticker chips, a quiet
  coral "+ Follow", no rules; still a drawer behind Lists on a phone.

**Kept, folded and dropped.** Kept: Your desk, the theme cluster (now "More
on …", only when something really shares the lead's theme), Market news,
the rail. Folded: the Trending list and the stories around the lead now
feed the faces, the four videos and Worth reading. Dropped: the verdicts
band (gone with grading), the issue number, the "that's today's issue"
footer.

**Found and fixed on the way**

- "Time ago" labels printed minutes in capitals ("5M AGO", "JUST NOW") next
  to lower-case hours on Markets rows, and Explore printed months as "jul
  20". Both now sentence case.
- The signed-out Today is cached for 20 seconds; right after this change the
  cache served the new page an old-shaped copy and it crashed until the
  cache expired. The cache has a new name, so a deploy cannot do that.
- An unused older Today builder still queried the database from outside the
  data layer; retired, its one live count moved into the data layer.
- About 110 lines of stylesheet rules nothing used any more (on Markets, the
  stock page and the old dispatch) removed.

**What needs Krisi**

Nothing. No migration, no dashboard change.

---

## 2026-09-27 — Direction B: new colours, type and shapes underneath everything

The whole site changes colour and typeface, while every page keeps its old
layout. That is deliberate: this batch replaces the foundation (tokens and the
shared building blocks). Pages are rebuilt one at a time on top of it,
starting with Today. The law is now `docs/DESIGN_LANGUAGE.md`.

**What a visitor notices**

- Cool white paper (`#FAFAFA`), white cards, near-black ink, grey secondary
  text. The warm cream, brass, verdigris and plum are gone.
- Coral appears only on the thing you can act on: Subscribe, Follow, Publish,
  a live recording. Green and red appear only on long/short and price moves.
  Errors, "saved" ticks, pending states and the edited marker are black and
  grey now, except errors, which are a crimson distinct from price red.
- Bricolage Grotesque for headlines, Inter for everything you read, JetBrains
  Mono only on ticker symbols. Six sizes in total, down from about fifty.
- No more uppercase letterspaced labels anywhere, including ones that were
  typed in capitals ("THESIS", "SEP 25", "@MARCUS_WEBB · JOINED 2024").
- Pill buttons, 14px cards and menus, 10px input boxes, circular faces.
- **Hebrew now looks right.** Measured in the browser: on the live site
  today a Hebrew headline is drawn in Times New Roman and Hebrew body text in
  Arial, because the font loader's built-in fallback caught Hebrew before the
  Hebrew font. It now draws in Heebo, at the same heavy weight as the
  English headlines.

**How the contrast rule is enforced**

Each colour has two tones, bright for fills and deep for words. `bg-coral`
brings its own black text; `text-coral` is the deep tone; the bright tones
cannot be used as words. `npm run test:contrast` (now in CI) measures every
word-on-background pair in both themes and fails under 4.5:1, and scans the
code for white text on a coloured fill, uppercase labels, mono off a ticker
and the retired colours.

**Found and fixed on the way**

- **Every ticker share image on the live site fails (HTTP 500).** The font
  name was encoded twice when fetched from Google, which answers 400. Fixed,
  and the image is redrawn in the new system.
- Small ink buttons (Join Stoa among them) would have rendered black text on
  black: the class-merging helper did not know the new size names and threw
  the text colour away. It now knows them.
- The faint grey was the colour of 325 pieces of real text (dates, counts,
  durations) at about 3:1. They now use the readable grey.
- The storefront font options pointed at fonts that are no longer loaded;
  four of six storefront colour swatches no longer passed the storefront
  check; its default was the old green. All replaced.
- The Saved page labelled the retired verdict type "VIDEO · CALL".
- The storefront accent checker compared against a paper colour the site
  had not used for months.

**Primitives, and what moved onto them**

Button (pill: ink, ghost, coral), Chip (ticker, stance, quiet), Card,
Avatar (circle), SectionHeading. Moved: 48 files onto the new button names,
18 hand-styled buttons onto the shared recipe, 51 hand-built cards onto Card,
6 hand-drawn avatars onto Avatar, 21 files onto the new chips. Not moved: see
the batch report (about 290 raw buttons that are icons, tabs, menu rows and
tiles; about 80 cards with links, animation or editor wiring; the landing
page's face mosaic).

**Decided by Bar**

- **Errors are red, by a written exception.** A failed payment or a rejected
  form must not read as neutral. Errors use a crimson (`#B0164F`, `#FF7FA8`
  in dark mode) held well away from the price red, so an error cannot pass
  for a price move; the contrast check fails if the two drift together.
- **Reports get a sixth size, "reading" (17 to 18px, generous line
  spacing),** used only in the report body and the Compose editor. The check
  fails if it appears anywhere else. Found while doing this: the published
  report body was still set in the headline face (it used to switch to
  Fraunces for reading); it now reads in Inter like the editor, with
  headings in Bricolage.
- The storefront accent never colours Subscribe; Subscribe is always coral.

**What needs Krisi**

- Re-paste `docs/email-templates/confirm-signup.html` and
  `reset-password.html` into Supabase: they now use the new palette.
- Nothing to apply in the database.

---

## 2026-09-27 — The rulebook describes the product as it is now

Every session, ours and Krisi's, starts by reading these docs. They still
described grading and the old design as current, which is how removed work
comes back. This batch is almost all words: the docs, comments, fixtures and
a few lines of copy. Nothing about how the site behaves changed.

**What the docs now say, everywhere**

- A publication is a video, a brief or a thesis. It may declare a **stance**:
  one ticker and a direction, long, short or hold. One stance per
  publication, frozen once it is published.
- Nothing is graded, scored, locked or resolved. No track record, no score,
  no seal, no Verdict type, no locked entry price, no target, no horizon.
- Edit markers stay, and are independent of grading.
- Analysts are followed and paid for their judgement, not scored on it.
- The database column `locked_at` survives under its old name but only
  records when a piece was published.

**Rewritten:** CLAUDE.md, AGENTS.md, README.md, PRODUCT_MODEL.md,
FRONTEND.md (its Compose section still walked through four types and the
Verdict call screen), COMPOSE.md, MOTION.md (the seal animation, the lock
modal and a score odometer), ROADMAP.md (whose first line still called the
graded track record the moat), BACKEND_BRIEF.md and DESIGN_LANGUAGE.md.
BUILD_SPEC.md is kept as history with a notice at the top.

**The design is flagged as on its way out.** FRONTEND.md, DESIGN_LANGUAGE.md,
AGENTS.md and CLAUDE.md now say the current visual system (Fraunces, cream
paper, brass, hairline broadsheet rules, zero-radius corners, uppercase
letterspaced mono labels, black primaries, 6px corners) is pending
replacement by `docs/design/direction-b.html`. The tokens themselves are
unchanged; that is the next batch. Direction B's own sample screens still
show a Verdict type and HIT/MISS receipts, so it now carries a comment
saying to take its visuals, not its product.

**Found in the sweep and fixed**

- The compose assistant's instructions told the AI that "Stoa grades their
  published calls against the market". It now gives the real reason the
  analyst writes their own view.
- The delete dialog said a piece could be deleted because it "carries no
  call" (the rule is now: no stance and nobody bought it); the branding
  preview promised a "call record"; the Feed's last card said "new calls
  publish at market open"; the template picker and assistant pointed at a
  "call panel" that no longer exists; the Treasury pages explained yields in
  terms of a call.
- **CI had failed on every run since 2026-09-24.** The grading removal
  deleted the `test:engine` script but `.github/workflows/ci.yml` still ran
  it, so CI stopped there and never reached the valuation, ranking, RLS or
  build checks (deploys were unaffected). The step is removed.
- The Cursor rule every Cursor session loads described an even older system
  (signal blue, Space Grotesk, 8px buttons, "grade tags").
- Comments, `.env.example`, the operations docs (SCALE, MARKET_DATA,
  BACKEND, platform) and the /dev fixtures. Docs whose whole subject is the
  retired model (PRODUCT.md, design-system/MASTER.md, the design skill,
  GROWTH_RESEARCH, PRODUCT_AUDIT, the backend deep dive,
  BACKEND_DATA_CONTRACTS) carry a notice instead of a rewrite.

**Found and left**

- **Legal page content** (`src/lib/legal/content.ts`, `constants.ts`) still
  describes locked price targets, horizons, Hit/Miss and MOAT scores. Left
  for counsel, with the compliance brief and the landing page.
- **Dead grading leftovers in code:** the "Drives target" switch on the
  valuation and scenario blocks (nothing reads it), `benchmarkReturn` in the
  market engine, the `creatorScore` cache key, `supabase/bootstrap-remote.sql`
  (recreates the old outcome enum), `scripts/fix-main-conflicts.sh`, and a
  `.ledger-card` check in `scripts/simulate-users.ts`.
- **Design leftovers for the token batch:** the email templates, the stock
  share image, and the design comments in `globals.css` and the Today
  components all name the retiring system.
- "Live calls" in the plan perks list was checked: it is a suggested
  subscription perk beside "Video access" and "Model downloads", meaning live
  sessions with members, and nothing reads it as grading. Left as is.

**What needs Krisi**

- Nothing to apply. The `prevent_locked_report_edit()` comment set by 0063
  still mentions `prevent_prediction_terms_edit`, which 0067 dropped; it is a
  database comment only and can be corrected whenever `predictions` is
  dropped.

---

## 2026-09-24 — Removing grading, step two: the grading machinery is gone

Nothing on Stoa is graded, scored or resolved any more. A publication keeps
its stance (ticker and direction); everything that graded it is deleted.
Edit markers, the market data layer, the ticker-metrics refresh, the
subscription expiry job, the stance chips and the fact-checker's verdicts
are untouched.

**For someone using the site**

- **No seal, score or track record anywhere.** The report page's call block,
  the seals on the Feed, profile tiles, Dispatch and Studio, Today's and the
  landing's Verdicts, the ticker page's open calls and resolved history,
  hit rates, "resolved calls" counts, the private track record page, the
  score ring and the /scoring explainer are all gone. /scoring and
  /how-it-works forward to the home page, /studio/track-record to Studio.
- **Compose has three types: video, brief, thesis.** The Verdict type and its
  rules are gone. The Call feature is now **Stance**: a ticker and long, short
  or hold, with no target, horizon or entry price. The button reads Publish
  and publishes in one press; there is no lock confirmation.
- **The direction chip now sits beside the ticker on the report page and on
  report cards**, where it used to live inside the call block.
- **Markets' chart is a plain price chart**: no target lines, no HIT/MISS
  marks, no legend.
- **Copy no longer promises grading**: site description, About, footer, the
  research-not-advice bar, the paywall, the subscribe modal, the first-report
  banner, the edit marker ("The ticker and its direction can never change"),
  and the stock share image.

**What replaced the ranking terms**

- **Feed and Explore:** a clip used to lose 15% of its score when its call
  missed (5% for a near), and the analyst's Track Score carried 3% of the
  Feed weight and 4% of Explore's. The penalty is gone with nothing in its
  place. The Feed's 3% moved to completion (how much of a clip people
  watch); Explore's 4% to the follow proxy (how likely the viewer is to
  follow someone new). Weights still sum to one.
- **Dispatch:** "is a call" (+25) became "declares a stance" (+25), the
  closest like-for-like. The target-price bonus (+20), the analyst's score
  (up to +15) and the hit/near bonus are gone, with nothing in their place.
- **Search:** analysts were sorted and boosted by score; they now sort by
  followers and get a small boost from the log of their follower count. The
  database's own analyst search is rewritten the same way in 0067.

**"Waiting for grade review" became published.** It meant one thing: a call
reached its horizon with no closing price and a person had to grade it.
With nothing to grade it has no meaning. Every access rule already treated
it exactly like published, so folding it in changes nothing a reader can
see. The code now asks for published only; 0067 moves the 30 such
publications (all demo) and refuses the status. Until 0067 is applied those
30 read as not live (their audio brief answers 403).

**0062's delete rule.** Nothing depends on it any more. Its delete function
was replaced by 0066 and is replaced again by 0067 without the calls check
(since 0065 every call's direction is its publication's stance, so the
stance refuses exactly what the call did). Its body guard was replaced by
0063, and the claims guard it added only reads the cascade flag. The Studio
and the delete action check the stance and purchases, never calls.

**The data: migration `0067_retire_grading.sql`.** Needs 0065 and 0066, and
goes on after this code is live. It deletes no publication and drops no
table: waiting-for-review becomes published (30, all demo); the 907
Verdict-type publications become theses when their text runs past 300
characters and briefs otherwise (758 and 149; one is not demo); scores,
ratings, tiers and breakdowns go back to their defaults and the 403 score
snapshots are deleted (all demo); the calls table becomes a read-only
archive (the guards that froze calls, blocked their deletion and logged
each grading are dropped, and one rule refuses every write; the demo purge
keeps its exception); every access rule, counter and trigger that named the
review status is rewritten without it. It checks its footing and its work
and refuses otherwise. **Rehearsed in a local Postgres on a copy of the live
rows: 33 of 33 checks**, including no "last edited" time moving, no audit
entries written, and a planted stance mismatch refusing the whole run.

**The demo seed** writes briefs and theses with a stance and nothing graded.

**Holes left on purpose (not filled), and what they look like now**

- **Landing:** the verdicts column is gone. On a desktop the creators wall
  now sits in the left half and the right half is empty; on a phone nothing
  looks missing. The tagline is one sentence, the activity line reads
  "N publications · N analysts", and the closing "Read the record before you
  trust the opinion." line is gone (just the two buttons).
- **Dispatch:** the locked-calls column is gone. The board shows Research and
  On the wire on a three-column grid, so the third slot is empty on a
  desktop. The lead has no seal (blank space right of the headline). The
  "How Stoa works" section (the call locks / the market grades / the record
  stands) is gone entirely. The intro reads "Today's research."
- **Studio:** Track record is gone from the sidebar and the phone tabs (the
  entries are removed, not dead links). The publications list lost its OPEN
  CALLS and RESOLVED filters and the open-call progress rows.
- **Earnings:** the "Open Track record" button is gone; the empty state is a
  title and one sentence.
- **Compose picker:** three cards on a four-column grid, so on a wide screen
  the fourth slot on the right is empty. Phones show three rows.
- **Search:** the analyst card's bottom row ("N resolved calls") is gone; the
  card ends after the headline.
- **Markets:** stock, fund and macro pages go chart, publications,
  fundamentals, peers; the coverage box, open calls and resolved history
  are gone. The quick-look sheet is the chart and "Open full page". The
  sector page lost its coverage box; its analysts now show publication
  counts. Explore's bands still say "N calls" and "Newly called", which now
  count publications with a stance.
- **Report page:** the side column starts at the disclosure block.
- **Today:** the Verdicts ledger is gone; Trending and Your desk run straight
  into Market news.
- **Inbox:** the CALLS filter, call notifications and their preference
  toggles are gone.
- **Footer:** "How calls are graded" is gone.

Hidden rather than left empty (the one exception): the landing's verdicts
column and Dispatch's locked-calls column, which would otherwise have drawn
an empty half with a rule beside it and an empty "Locked calls" column.

**Reconciliation pass (rule 7): what still assumes grading**

- **Legal pages** (Terms "Track Record & Immutability", Privacy "grade locked
  calls", the disclaimers on MOAT scores and Hit/Miss grades, the GDPR
  erasure note). Not touched: they are for counsel.
- **Historical docs** (BUILD_SPEC, the backend deep dive, PRODUCT_AUDIT,
  GROWTH_RESEARCH, SCALE, ROADMAP, V3_HANDOFF, DESIGN_LANGUAGE, the legal
  compliance brief) still describe grading. AGENTS.md, CLAUDE.md,
  PRODUCT_MODEL.md and COMPOSE.md are rewritten; README, FRONTEND, MOTION and
  the backend brief carry a "grading is retired" note over their old
  sections.
- **One bridge in the code, on purpose:** until 0065 is applied a
  publication's direction is read from its archived call (the chips, the
  Markets counts, the delete rule). It goes with the table.
- **In the database after 0067** (for the release that drops `predictions`):
  the table, the `platform_stats` view's `locked_calls_tracked`, the RPCs
  `resolved_counts_by_authors`, `ticker_call_activity` and
  `get_moat_snapshots`, the `moat_score_snapshots` table, the score columns on
  profiles, the `call` and `resolution_pending_review` enum values, and the
  demo purge's delete of calls. The RLS test that a client cannot update a
  call still holds.
- **62 former verdicts have clips.** They are subscribers-only and were kept
  off the Feed and Explore because a verdict was hidden while open. Once 0067
  relabels them they join the Feed and Explore like any subscriber video.

**Found in passing**

- The grading run was the only thing refreshing the `platform_stats` view;
  the daily ticker-metrics cron now does it.
- Page payloads are cached in Next's data cache, which can serve a payload
  written by older code for a few seconds after a change. Locally, Today
  crashed once on a stale payload from before the broadsheet rebuild. The
  sector payload changed shape here, so its cache key moved on.

**Checked in a real browser at 1440 and 390, signed out:** 36 addresses each
(landing, Today, Feed, Explore, Markets, a stock, a fund, a macro page, a
sector, a theme, a former verdict free and paid, a publication awaiting
review, a thesis, a brief, a video, a profile, search, Dispatch, About,
Pricing, the three redirects, and every dev fixture for Compose, Studio,
Feed, Today, landing, profile, Markets, Dispatch and components). No page
errors, no sideways scroll, no seal or score element, and no grading word
except "price target" inside third-party news headlines. In the Compose
fixture the Stance opens from the publish screen, takes NVDA short, and the
menu row reads "NVDA · SHORT". Lint, typecheck, build and every test suite
pass.

**For Krisi**

- **Order:** apply 0065, then 0066, then merge this, then apply
  `0067_retire_grading.sql`. 0067 refuses every insert into the calls table,
  which the old publish path still does. Run it as one transaction (the CLI
  does; in the SQL editor run the whole file at once). It prints "Grading
  retired. 1128 calls archived read-only" or refuses and changes nothing.
- **This code needs 0065:** without the stance column a new publication has
  nowhere to keep its direction.
- **Outside the repo:** delete the deployed `attest-price` edge function in
  Supabase, the `grade-cron` Sentry monitor, and any QStash schedule for the
  `grade` job. `vercel.json` no longer lists the grade cron.
- The legal pages need counsel before they stop describing grading.

---

## 2026-09-24 — Removing grading, step one: subscriptions end on their own, and every publication carries its stance

Grading is being removed. A publication keeps a **stance**: its ticker and a
direction (long, short or hold), one per publication. This batch only makes
that safe and moves the data. Nothing is deleted, and grading still runs.

**For someone using the site**

- **Every ticker and direction chip now comes from the publication itself,**
  not from its call: Today, Feed, Explore, profiles, sector and theme pages,
  the landing page, video cards, the ticker page, the dispatch, search and
  saved. A publication with a stance looks exactly as it did.
- **A publication with a ticker and no call now shows its ticker,** with no
  direction beside it. Before, it showed a theme tag. There are 609 of these
  in the demo data. A publication with no ticker still shows its theme tag.
- **Markets counts publications.** "Newly called" is the first live
  publication with a stance on a name. The covered-names line says "11
  calls" where it said "4 open calls": it now counts every live long or
  short publication, where before it counted only unresolved calls, and
  included archived ones.
- **Every ticker page works again.** It had been showing "Something broke on
  our side" for everyone (confirmed live on AVGO, MSFT and SPY). The chart
  was handed a colour it could not read.
- **The audio brief mentions the direction.** It never had: it asked the
  database for a field that does not exist, and the lookup always failed.

**1. Subscription expiry has its own job.** It used to be the first step of
the nightly grading job, so switching grading off would have left lapsed
subscribers with paid access. It now runs by itself daily at 00:00 UTC, with
its own Sentry monitor (it declares its own schedule, so a missed night
alerts with no dashboard setup) and a Slack alert when it fails or expires
anything. It talks to the database directly, not through the job queue, and
shares no code with grading. How it was proved: in a separate copy of the
code with the grading job deleted outright, the code still type-checked, and
the new job ran against a stand-in database. Without the secret it refused.
With it, it asked the database to expire subscriptions, reported the count,
and checked in with Sentry twice (started, finished). With the database
failing, it returned the error, checked in "error" and raised the failure
alert.

**2. The stance lives on the publication.** Migration `0065_publication_stance`
replaces the old, never-applied `0065_draft_call_fields` (draft direction,
target and horizon), which is deleted. It adds the direction beside the
ticker, refuses a direction without a ticker, copies every call's direction
onto its publication, and freezes the stance with the ticker once published.
It checks its own work and refuses to change anything unless every call ends
up carried by its publication. Rehearsed on a copy of the live rows: **1,128
of 1,128 calls copied** (830 long, 208 short, 90 hold). Every call's ticker
already matched its publication's, so no ticker moves. The 609 ticker-only
publications get no direction, nobody's "last edited" time moves, and a
planted mismatch rolled the whole thing back. Drafts save their direction to
it, and publishing writes it before the publication locks.

**3. Read from the publication.** The ten queries that pulled the whole call
record now pull only what grading still shows (the seal, entry, target,
return), and every chip reads the publication. Until 0065 is applied, the
direction is read from the call through one bridge. The values are the same
row for row, so the site works before and after the migration.
Walked in a real browser at 1440 and 390 on ten surfaces, every card checked
against the database, before the change and after it. Every direction
that showed before still shows on the same card. None appears where it
should not, none is wrong, and no empty chip is drawn anywhere. The Feed was
opened on AAPL (LONG), SCO (LONG) and INTC (ticker alone). Compose still
saves drafts and reaches Publish for a verdict and a thesis, with the same
number of taps. The test drafts were deleted.

**4. Deleting publications, decided by Bar.** Migration 0062 allowed
deleting any publication with no call, which would have made everything
deletable once calls are gone. Now a published publication that declares a
stance can be archived but never deleted, which refuses exactly what 0062
refused. A publication anyone has bought is never deleted, whatever its
stance: before this, a paid publication with no call could be deleted and
the buyer lost it. The Studio offers Delete only where the rule allows it,
the server checks again, and migration 0066 enforces it in the database.
Rehearsed in a local Postgres. The Studio at 1440 and 390 shows Delete on
45 of Marcus Webb's 100 publications, exactly the ones with no call and no
purchase.

**Reconciliation pass.** Every surface that showed a ticker or direction was
checked for anything still reading them from the call; TypeScript now
refuses it (the joined call has no ticker or direction). It found one real
problem in this batch's own work, fixed: a draft that lost its ticker while
holding a direction would have had its save refused and the creator's other
edits dropped silently. The product model and frontend docs now state the
anchoring rule around the stance. Still reading the call on purpose,
because they are grading and go in the next step: seals, HIT/MISS, the
Verdicts ledger, the ticker page's open and resolved calls, the sector
page's open-call counts, the "Call" content badge, and which publications
the Studio offers to delete.

**For Krisi**

- **Apply `0065_publication_stance.sql`, then `0066_delete_rule_stance_and_purchases.sql`**
  (0066 needs 0065's column). Do not apply the old
  `0065_draft_call_fields.sql`; it is gone from the repo. It prints "Stance
  copied: 1128 of 1128" (or the count on the day). If it refuses, nothing
  changed and the message says which rows disagree. Until it is applied a
  draft's direction stays in the tab, as before.
- **Grading has not run since 14 September.** Its last activity in the audit
  log is 14 September 21:02 UTC. 79 open calls are past their end date (the
  oldest from July), and three subscriptions have been past renewal since
  15 to 17 September and are still active (demo readers reader_omri and
  reader_pauline, so no real money). Worth checking the Vercel cron log, the
  `grade-cron` Sentry monitor and #bugs for dead letters: the cron may be
  queuing to QStash and the consumer failing. The new expiry job will expire
  those three on its first run.
- `vercel.json` now has six daily crons. The new one is daily on purpose.
- Once 0065 is applied, the bridge (the call's direction on the join, the
  column check, the calls path in the Markets counts) can go with grading.

---

## 2026-09-22 — Today rebuilt as a broadsheet

Today (`/home`) is now the approved broadsheet: a nameplate, a 3 / 6 / 3
package around the lead, then Trending now beside Your desk, the Verdicts
ledger and Market news, on one card anatomy and five type sizes.

**For someone using the site**

- **A nameplate instead of the masthead.** `STOA` letterspaced, one ink
  rule, one mono dateline. On a phone the `Lists` control sits at the right
  of that dateline and opens the rail as a drawer.
- **The lead is a package.** The lead in a 4:3 frame with its eyebrow,
  headline and byline in white over the picture; under it two follow-ups
  chosen for the same ticker, sector or theme, so the story holds together;
  two picture stories to the left, four text stories to the right. A lead
  with no clip takes the same slot on paper.
- **One card, everywhere.** Square 16:9 image, eyebrow (`NVDA · LONG`, or
  the sector, with TRENDING or NEW in front), headline, then `Name / Date`.
  No avatars, no content badges, no pills on images: the duration is mono
  text on the eyebrow line and the play glyph is small in a corner.
- **The rail belongs to the page.** Text rows on dashed hairlines, a quiet
  `+ Follow`, the day change but no price. Nothing in it is a black button
  and no row scrolls sideways.
- **Nothing scrolls sideways on a desktop.** The horizontal bands are gone:
  Trending now is a numbered list of five, Your desk a 2 × 2 grid, Verdicts a
  ledger (seal, ticker and direction, headline, entry → exit, return), news
  two text lists. On a phone the page is one scroll and only Your desk moves
  sideways, with the next card peeking at the edge.
- **Gone from Today:** the theme cluster band, the Save toggle on rows, and
  the "Most watched" strip. Saving still lives on the publication page.

**Checked in a real browser at 1440 and 390:** nameplate 87px and 79px tall,
every type size exact, 60px between sections and 24px title to content, 20px
and 16px gutters, zero radius on images, no element wider than the screen,
a touch swipe on the page does not pan it, the desk scroller does, and the
Lists drawer opens.

**The accent is brass.** The mock's green collided with the site's own
meaning of green (the LONG chip, the HIT seal): built that way, `ZION ·
SHORT` read in the colour of LONG. Bar chose brass: a darkened brass
(5.3:1 on the paper, measured; the site's chip brass is 3.7:1, too light for
10.5px text), a dark-mode value (7.8:1), and a light brass over the lead's
scrim. Green and red stay strictly semantic: inside an eyebrow only the
direction word carries its colour, returns are green or red, seals are
unchanged everywhere. Checked at 1440 and 390 in light and dark that no
brass element shares a colour with a LONG chip, a SHORT chip or a seal.

**Two phone fixes carried in this batch**

- **The Compose type picker is one tap on a phone.** The row was a
  disclosure that opened, then offered Start; it is now the link itself, so
  the phone's click count matches the desktop's for every type.
- **The report page's scrub bar is reachable without scrolling on a phone.**
  The clip frame is now sized from the room between the nav and the floating
  tab pill, so its bottom edge, where the bar sits, is never under the pill
  on arrival.

**For Krisi**

- No schema change. `TodayPagePayload` gained `followUps`, `pictures` and
  `textStories` and lost `secondary` and `theme`; the builder picks them.
- Markets still renders its publication rows through the old Today row
  (`HeadlineRow`) and the news band; those keep the old look on purpose
  until Markets gets its own pass. The Dispatch masthead's `home` mode is
  now unused.

---

## 2026-09-22 — Compose with less to read, a scrub bar on every clip, Today no longer pans

Three fixes from the phone: publishing had too much copy between starting and
pressing Publish, no video could be dragged to a point, and Today slid sideways.

**For someone using the site**

- **Compose says less and takes fewer taps.** No screen carries an
  explanation any more: a heading, the work, one button. The features menu on
  the publish screen is each feature's name and its state ("NVDA · Long ·
  target 30", "3 cards", "Not added") and nothing else; a feature left half
  done still says what is missing, in rust. The only sentences left are
  refusals and the rules a creator would otherwise get wrong: the verdict's
  visibility, that the target is not the live price, what a locked call
  cannot do, the $2B cap.
- **The headline lives on the content screen, so every type is two steps.**
  Above the take and the report (where it has focus on arrival and Enter moves
  into the text), under the clip and the call (Enter in the target jumps to
  it). The separate headline screen is gone. The tags step opens its list on
  arrival, so the primary tag is one tap.
- **Clicks from choosing a type to Publish, counted in a real browser**, with
  the disclosures' three answers and the verdict's Lock it in confirm kept:

  | Type | Before (desktop / phone) | After (desktop / phone) |
  |---|---|---|
  | Video | 12 / 13 | 11 / 12 |
  | Brief | 10 / 11 | 8 / 9 |
  | Thesis | 11 / 12 | 8 / 9 |
  | Verdict | 12 / 13 | 11 / 12 |

  What remains is required: the content, a headline, a tag, three
  disclosures, Publish, and for a verdict the confirm. (The phone's extra tap
  in this table, a row that opened before its Start button, is gone in the
  Today batch: tapping the row starts the type.)
- **Every playing clip has a scrub bar.** A hairline along the frame's edge
  that shows progress and can be dragged to any point; it thickens while held
  and has a tall touch area, so it is easy to grab on a phone. The Feed's
  existing progress line at the top of the stage became the bar rather than
  gaining a second one. The report page drops the browser's control bar for
  Stoa's own chrome: tap the picture to pause, mute top-right, the bar along
  the bottom, so it sits under the overlays like the Feed. The Explore and
  Dispatch cards and the landing lead carry the same bar. Profiles play
  nothing inline (their tiles open the report), so nothing changed there.
- **Today no longer scrolls sideways on a phone.** The lead's poster bleeds to
  the screen edge with a negative margin, and the column it sits in is its own
  scroller, which the browser then let pan 20px to the right. The column now
  scrolls one way only. Its horizontal bands (Verdicts) still scroll on their
  own.

- **Autosave no longer writes a second draft.** Found while counting clicks:
  pressing Continue twice within a couple of seconds on a new piece saved two
  draft rows, because the second save started before the first had returned
  an id. Saves now run one after another and share the id the moment it
  exists. The seventeen test drafts this left on the marcus_webb demo account
  were deleted.

**For Krisi**

- Nothing new in the database. The publish path is unchanged; the client
  refuses the same things in the same order (content, headline, tag,
  disclosures), now on two screens instead of three.
- Any analyst may have duplicate drafts from before today; they are harmless
  and delete from the type picker.
- The verdict's visibility card still states the two unbuilt halves in one
  line (the call is readable by anyone; no flip to public at resolution).
- On a phone at the report page's initial scroll, the clip's bottom edge, and
  so the bar, sat under the floating tab pill until the reader scrolled.
  Fixed in the Today batch: the phone frame is sized from the room under the
  nav and above the pill.

---

## 2026-09-22 — Studio chrome, playhead, camera, Insights

Authoring and Studio, after the Compose pass: the playhead can be dragged,
camera recording fills the screen without a zoomed crop, Back behaves like
other apps, the sticky Reading / Publishing / Account bar is gone from Studio,
and creators finally have an Insights page with real play counts.

**For someone using the site**

- **The playhead can be dragged, including back to the start.** Scrubbing
  pauses the clip so the pin is not fighting playback. The knob sits above
  the filmstrip with a larger hit area, so the trim handles no longer cover
  it at 0.
- **Camera recording is a full-screen camera, not a zoomed box on Compose.**
  The live picture is shown whole. A laptop webcam is no longer asked for a
  1080×1920 portrait stream that cropped the face.
- **Back goes to the page you came from.** Compose opened from the Feed
  returns to the Feed; opened from Studio, to Studio. If there is unsaved
  work, the leave dialog still runs, then the same return. A first-load with
  no page behind it still lands on Publications.
- **The Reading / Publishing / Account bar no longer rides the screen on
  Studio.** Studio has its own tabs in the page (Publications, Insights,
  Track record, Audience, Storefront). On Library, Wallet and the rest, the
  group row sits at the top of the page and scrolls away with it.
- **Insights is a real creator page.** Plays, finished plays, page opens and
  click-throughs come from Stoa's own events, not a Bunny or Mux dashboard.
  Publications lists plays separately from page views. Playing the clip on
  the publication page now counts as a play too.

**For Krisi**

- No new tables. `video_clips.play_count` / `completion_count` /
  `click_through_count` and `reports.views` are what Insights reads. Confirm
  the `video_view_events` trigger still bumps those counters on the
  partitioned table.
- Bunny Stream analytics is not wired and is not needed for this page.

---

## 2026-09-22 — Compose, video wait, Feed and Explore

A professional pass over publishing and discovery: less chrome, the right
numbers on a call, image overlays that actually persist, and clips that go
live as soon as Bunny can play them.

**For someone using the site**

- **Price attestation is gone.** The quote protocol on Compose and the
  publication page produced error messages ("Too Many Requests", failed JSON)
  and never locked anything. Entry still locks from the live price at publish.
  The target is the number the analyst types.
- **Target is not the live price.** The call editor and the lock modal label
  Entry as the live price at publish, and Target as the number you set. They
  are no longer described as the same lock.
- **Compose is quieter.** Shorter step copy, no three-column "how the line
  travels" mockups, and the lock modal closes as soon as the publication is
  out so an upload is not sitting under the seal. Upload progress is in the
  header.
- **An image on a video stays on the video.** Overlays used a local `blob:`
  link that died when the tab closed. Images now upload to storage first.
- **Processing says how far it has got.** The publication page polls more
  often, shows encoding percent when Bunny reports it, and treats an encode
  that has reached 100% as playable without waiting for Bunny's Finished
  flag. Follow-ups still look for about two hours if the webhook is missing.
- **Feed and Explore remember you.** Likes, saves and follows persist after
  refresh. NEW and TRENDING markers show on both surfaces. The Feed poster
  lifts sooner, and the duplicated date line on a phone is gone.

**For Krisi**

- The `attest-price` edge function is no longer called. It can be retired
  when convenient; nothing in the app depends on it.
- Encode wall-clock is still Bunny's. Confirm the Stream webhook hits
  `/api/webhooks/bunny` and QStash `video-reconcile` is registered, so a
  finished clip does not wait on a poll.
- Rotate the Bunny library key if it was pasted into chat.

---

## 2026-09-18 — Publishing audited end to end on the live site: seven fixes, and what is still open

A signed-in functional audit of publishing on stoamarket.ai, one publication
of each type with a different mix of features each time, then edit, archive,
restore and delete. What was verified by doing, what broke, and what needs
Krisi are all below. The test publications were archived afterwards (they
carry locked calls, so they cannot be deleted; see "For Krisi").

**For someone using the site**

- **A trimmed clip now plays trimmed.** The brass ends of the filmstrip were
  saved but every player ignored them: the recorded 12-second clip, trimmed to
  8.8 seconds in Compose, played and looped over all 12 seconds on the
  publication page, and the play button said 0:12. The report player and the
  Feed now start at the kept region's first frame, turn back there at its end,
  and say the kept length. A trim with no overlays used to be dropped entirely
  (the edit was only stored when there was an overlay); it is stored now.
- **A locked card placed on a video is sealed in the player.** The evidence
  rail showed the Kill switch as "SEALED · TAP TO UNLOCK" to a signed-out
  visitor while the same card's words were drawn in full over the video from
  6 to 9.5 seconds. The overlay now draws a sealed card the way the rail
  does; Compose's own preview still shows the author what they placed.
- **Overlays on the Feed.** The Feed's clip query never fetched the stored
  edit, so nothing was ever drawn over a Feed clip and no trim applied there.
  Found by reading while fixing the trim; the Feed player in the browser
  pane could not be driven to confirm it live.
- **A verdict's clip stays with the verdict.** The Lifeway verdict's video,
  and the card text beside it, turned up on the Feed for any signed-in reader
  and on Explore for visitors, although the verdict is subscribers-only while
  the call is open. Verdict clips are no longer Feed or Explore items.
- **Editing only the headline no longer records "Evidence cards" as changed.**
  Changing the video's headline produced an EDITED marker that listed the
  cards too. Postgres stores card payloads with its own key order, so the
  saved deck never matched what Compose sent even when nothing had moved.
  The comparison now ignores key order.
- **The dates beside a horizon match the record.** The lock confirmation said
  "December 17, 2026" for a three-month call locked at 01:39 Israel time; the
  record carries December 16, because the server counts from the exchange's
  own day (New York) and the screen counted from the analyst's. The lock
  modal, the horizon picker and the verdict screen now all count from the
  exchange's day, so the date on the screen is the date on the record.
- **No more raw error text under "Price attestation".** The call editor and
  the publication page showed a quote library's own exception ("Unexpected
  token 'T', \"Too Many Requests\" is not valid JSON") whenever the upstream
  feed rate-limited. The app now turns that into a plain line ("Quote service
  is busy...") whatever the edge function sends back.

**Verified by doing, on the live site, signed in**

- Video: the camera path (a synthetic camera, since the browser pane has no
  device) with pause and resume, 12 seconds; trim; a cover frame; a text
  overlay from 2 to 6 seconds at the top; a card inset from 1.5 to 5 seconds
  and a locked card full-frame from 6 to 9.5 seconds; a NFLX long call; two
  cards; a thesis; tags. Uploaded at publish, transcoded by Bunny and playing
  as HLS in under a minute; 241 frames decoded in four seconds; overlays
  appear at the stated times.
- Brief: 194-character take, a gold (XAUUSD) short with a target and a
  custom 42-day horizon, two cards (one locked), tags. Entry $4,387 locked.
- Thesis: three headings, an uploaded figure, two inline cards (one locked),
  a SPOT long call, subscribers-only. Signed out, the body is withheld and the
  locked card is absent from the data as well as the page.
- Verdict: NVDA refused ("a $4.9T company"), gold refused ("a macro
  instrument with no market cap"), LWAY accepted at $472M; a 20-second
  uploaded clip, then Replace with a 6-second clip and back; one card. A
  second verdict is refused on the screen ("Your next verdict unlocks in 30
  days. One verdict per rolling thirty days; this one is saved as a draft")
  and by the server when the publish endpoint is called directly (400, "Your
  next verdict unlocks in 30 days. One verdict per rolling 30 days.").
- Tags and calls are stored exactly as entered (read back with the public
  key). Each publication is on its report page and the profile; the video,
  brief and thesis are on Today; the video is on the Feed and Explore.
- Editing: the headline change saved with "Saved. The publication now shows
  an EDITED marker", and the marker's popover shows the old and new
  headline. The call is read-only in edit mode. Archive, restore and the
  typed-DELETE delete of a call-less brief all work with their toasts; the
  archived page stopped serving its content signed out; items with a call
  offer Archive only.

**Still open, not fixed here**

- **The verdict's call leaks, as before.** Signed out, the verdict page shows
  the ticker, direction and entry price (only the target is hidden), the
  profile shows "VERDICT · LWAY · LONG", and the public key reads the whole
  prediction row (target included), the publication's card payloads, and the
  verdict clip's playback URL.
- The cover frame chosen in Compose has no effect on the poster (documented:
  the choice is not stored).
- The rail seals a locked card for its own author too.
- The "1 month" chip stays lit after a custom date is picked.
- A deleted publication's address answers 200 with an empty "Report" page
  rather than 404.
- The draft-call fields still say "stay in this tab only" (migration 0065).

**For Krisi**

- **The deployed `attest-price` edge function is behind the repo.** The
  repo's copy has hidden raw upstream errors since 10 July; production still
  returns them. Redeploy it (`npm run supabase:functions:deploy:attest-price`).
- **Locked cards on a free publication are readable with the public key.**
  `publication_cards_read` grants a locked row whenever the body is readable,
  and a free body is readable by everyone; the seal is UI only. The same
  card's words also sit in `reports.video_edit`, which is public. Both need a
  policy that keys on the card's lock, not the body's access.
- The verdict leak is unchanged: `predictions_read`, `video_clips` and
  `publication_cards` are all readable for a published subscribers-only
  verdict. Still needs the gating and the visibility flip from 16 September.
- Migrations 0064 and 0065: 0064 is applied (overlays saved); 0065 is not
  (the draft-call line still shows).
- **The audit's four test publications are archived, not deleted**, because
  each carries a locked call and the app refuses to delete those. If you want
  them off the record entirely they need removing from `reports`,
  `predictions`, `publication_cards`, `video_clips` and `report_edits` by
  hand: reports 7daaae6d (video), 697befa2 (brief), 98f31f1e (thesis),
  aeb1fa49 (verdict), all under author 0d6fdfc7.

---

## 2026-09-18 — Today's rail fits, the video screen is one screen, and abandoned drafts stay unfiled

**For someone using the site**

- **Every row in the Today sidebar fits the rail.** Ticker rows needed 279px
  in a 240px rail, so Follow was sliced off, symbols were clipped and the
  lists could be dragged sideways. The price now sits over the day change in
  one mono block beside the symbol, with Follow on the right; every row is
  the same fixed height, so Trending and Popular line up with each other, a
  list shows five whole rows and rests on a row when scrolled, and nothing
  in the rail can scroll sideways. Same in the phone drawer.
- **The video screen no longer scrolls sideways.** The browser's own file
  control sat above the editor at its native width, wider than a phone. It is
  hidden now; Record, Replace and Remove video are three buttons that wrap.
- **One "Add overlay" control.** Five buttons sat under the timeline at rest.
  Now there is one, which opens a short menu (text, card, chart, visualize,
  image); choosing one adds it at the playhead and selects it, so its
  settings appear only then. Card is always on that menu: with cards it lists
  them, with none it opens the card library and places the new card at the
  playhead. Cards read as missing because the old Card button was disabled
  whenever the deck was empty, and on a new video draft it always is.
- **The headline is written under the video, on the same screen.** One quiet
  field and the dek below the editor, no preview cards, so the video stays
  the focus. Continue asks for it once the clip is in. A video's spine is
  therefore two steps (Video, Tags) and the tracker says so; the written
  types and the verdict keep three. Draft progress on the picker counts the
  same way.
- **Accepting the terms takes you through.** Ticking the marketing box on the
  consent screen when the account had already opted in at signup made the
  database refuse the duplicate consent row (the table has no update rule),
  and that refusal threw out of the screen after the terms had already been
  recorded: you were left on the consent page with "Something broke", and the
  logo was the only way in. This was not the bug fixed on 1 September coming
  back; it is a second cause of the same symptom that the earlier fix never
  covered. A consent already on record now stands as first given and is never
  rewritten, and accepting also drops any page cached while consent was still
  pending before it sends you to Today. Reproduced before and after.
- **A draft is filed only once it holds something.** The line: a headline or
  dek of at least three characters, a word in the report, a ticker, a tag, a
  card, or an overlay on the video. A chosen clip alone does not count, since
  a clip cannot be kept between sessions anyway. Leaving with less than that
  says "Nothing here is filed as a draft yet" and offers Leave or Stay rather
  than a save. Once a draft exists every change is saved, whatever it holds.
  Each draft row on the Compose picker now has Delete beside Resume, on
  desktop and on the phone.

**For Krisi**

- No schema change. `user_consents` still has no UPDATE policy; the app no
  longer needs one, because a consent is written once and never rewritten.
- The Settings marketing toggle went through the same refused write; it is
  fixed by the same change.

---

## 2026-09-17 — A slow encode still goes live, and a failed clip can be attached again in Compose

**For someone using the site**

- **Your clip no longer sits on processing until the next morning.** Two Jeen
  Technologies videos uploaded this afternoon reached Bunny, encoded (about an
  hour for a large phone file), and then waited here because Stoa stopped
  checking after ten minutes. Stoa now keeps checking for a little over two
  hours. The publication page also keeps asking, and it says a large phone
  file can take up to an hour.
- **Those two clips are already live.** Open the newest Jeen publications, not
  the older ones that failed this morning. The player is there.
- **If a live publication has no playable clip, you can attach one in Compose
  and save.** The video step used to freeze on anything already published, even
  when the only clip had failed, which pushed people to publish a second piece.
  A clip that is already playing still cannot be replaced. On the publication
  page, "Attach clip again" is still there.

**For Krisi**

- Bunny Stream webhook is still the fastest path when encoding finishes:
  `https://www.stoamarket.ai/api/webhooks/bunny-stream?secret=<BUNNY_STREAM_WEBHOOK_SECRET>`.
- Confirm QStash is delivering `POST /api/jobs/video-reconcile`. If it is not,
  Sentry now errors when a follow-up is skipped, and the only remaining looks
  are the open publication page and the daily 05:00 UTC cron.
- Encoding a ~90 MB, 17-second phone clip took about an hour in library
  705981. Worth checking encoding quota. Rotate the AccessKey that was pasted
  into chat.

---

## 2026-09-17 — A video that never stored its bytes fails instead of processing forever

**For someone using the site**

- **The second Jeen Technologies clip is no longer stuck on processing.** Bunny
  reported "Processing" and `hasOriginal: true` while storing zero bytes; the
  original file 404s. That is the same fault as this morning's empty upload,
  wearing a different status code. The publication now shows that the video
  failed. Open it while signed in as the author and choose the clip again on
  that page.
- **The next upload will not sit on processing if Bunny stored nothing.** After
  about 45 seconds with no bytes, or eight minutes from any other path, the
  clip fails and you can attach it again. A missing `Upload-Offset` is no
  longer treated as a finished transfer, and the file is sent in 4 MB windows.
- **I could not re-upload the original file from here.** It is not on disk, not
  in storage, and Bunny's original download 404s. A known-good demo MP4 PUT to
  the same library also sat at Processing with zero bytes, so Bunny's encoder
  for this library is not taking new files today. Retry the clip from the
  publication once that clears; do not publish a stand-in.

**For Krisi**

- Bunny Stream library 705981 is accepting create/PUT/TUS (HTTP 200) and then
  not storing the original (`storageSize: 0`, `encodeProgress: 0`, original
  404). The 7 September Hebrew clip in the same library encoded fine. Check
  encoding quota, billing, and Bunny support. The library AccessKey was pasted
  into chat earlier today; rotate it.
- The webhook URL is still the fastest path when Bunny does finish:
  `https://www.stoamarket.ai/api/webhooks/bunny-stream?secret=<BUNNY_STREAM_WEBHOOK_SECRET>`.

---

## 2026-09-17 — A finished video goes live in seconds, not hours

**For someone using the site**

- **Your clip plays as soon as Bunny finishes encoding it.** Publishing used to
  leave the video on "processing" until a Bunny webhook arrived, or until a
  daily cleanup at 05:00 UTC. The webhook is not arriving, so a finished clip
  could sit for hours. After the upload now, Stoa checks Bunny on its own
  (seconds, then a few minutes) and the publication page asks every five
  seconds. When Bunny is done, the player swaps in.
- **The upload checks that the file actually arrived.** A missing resume URL
  used to be guessed, which can look like a successful upload while Bunny
  stored nothing. That path is refused, and the transfer is confirmed before
  Compose moves on.
- **If the file never reached Bunny, you are told within about a minute**, not
  left on "processing". The Jeen Technologies upload from this morning never
  delivered any bytes, which is why it sat there. That clip is marked failed so
  it can be attached again. The uploader now refuses an empty file and checks
  that Bunny actually received the bytes before calling it done.

**For Krisi**

- The Bunny Stream webhook URL is still not registered (or not reaching
  `/api/webhooks/bunny-stream`). Please add
  `https://www.stoamarket.ai/api/webhooks/bunny-stream?secret=<BUNNY_STREAM_WEBHOOK_SECRET>`
  in the Bunny library. The follow-ups cover the gap; the webhook is still the
  fastest path when it works.

---

## 2026-09-17 — Publishing a video no longer dies as React error 441

**For someone using the site**

- **Locking a clip in Compose works again.** Publishing with a video was dying
  as a blank "minified React error #441". The real reason: the database had no
  column for the clip's trim and overlays, and the lock treated that as a
  crash. That column is in place now. If something else is wrong at publish,
  Compose shows the reason instead of a dead page.

**For Krisi**

- Applied `reports.video_edit` (jsonb) on STOA. Repo already had
  `supabase/migrations/0064_video_edit.sql`; it had not been run.

---

## 2026-09-17 — Compose: the toolbox rail follows the screen

**For someone using the site**

- **The left rail appears only where it can be used, and holds only what
  that screen can take.** On the writer it holds the card tray and the AI
  assistant, because a card can be dropped into the text and every reply
  the assistant makes lands there. On the cards screen it holds the tray
  alone, which is where the deck's order is set; the one AI action that
  serves cards, drafting them from what you have written, is a button on
  the screen itself. On the video screen it holds the tray alone, and only
  once a clip is loaded, because that is when the timeline can take a
  card. Before a clip is chosen, on a live piece's read-only clip, and on
  the take, the call, the headline, tags and publish there is no rail at
  all and the screen takes the full width.
- **The rail no longer folds to a column of icons.** That state was a stub
  for a rail that was always there. A rail that is there now is there for
  a reason, so there is nothing to fold.
- **On a phone** the same contents open as a drawer from the Toolbox
  button, on the same screens.

**Why.** The rail was built for the old workspace, where everything was on
screen at once and cards needed a permanent home to drag from. The
four-types model is a three-step spine with features behind a menu, and a
rail that was always present contradicted the structure beside it: an
empty card tray sat next to the video chooser and next to a live piece's
frozen clip. The rule lives in `src/lib/compose/rail.ts` with its tests.

**Reconciliation pass.** Every Compose screen of every type was walked at
1440 and 390 after the change: the rail and the drawer appear exactly on
the screens in the table in `docs/COMPOSE.md`, dragging a card into the
writer and onto the timeline still works, and the canvas spans the full
width where the rail is absent. `AGENTS.md` now carries the standing rule
that any batch changing structure ends with such a pass.

**What needs Krisi**

Nothing new.

---

## 2026-09-17 — Compose: the video step's two ways in are back, and a full audit of the restructure

**For someone using the site**

- **The Video type's first step offers Record with your camera and the
  upload drop zone again.** The four-types restructure merged the old
  "choose" and "edit" video screens into one, and the chooser was still
  wired to the "choose" screen, so a new video opened on an empty stage
  with nothing to press. Both ways in are restored on the one screen:
  recording has the portrait preview, the shutter, the REC clock with time
  left, Pause and Resume, and the review with Record again or Use this clip;
  uploading has the file picker and the drop zone. Both land in the same
  editor (trim, cover, overlays) and the same upload at publish. The same
  fix restores the chooser on a verdict's optional video.
- **A live publication's video screen opens to be read.** It used to offer
  Record, Replace and Remove video, and the trim and overlay tools, on a
  piece that was already out, and Save changes never sent any of it. Now
  the picture plays as it publishes, the controls are gone, and a line says
  the clip and what is placed on it are the record.
- **Lint passes again.** Main has failed `npm run lint` since the features
  menu landed (the React Compiler could not keep the workspace's memoized
  callbacks around one render-time value). Nothing a visitor sees; the
  cause was one line and is fixed.

**The audit, type by type.** Every feature below was exercised in a real
Chrome at 1440 and 390 on the `/dev/compose` fixtures (signed out, so saves
and publishes fail on purpose and the failure lines were read instead):

- Video, brief, thesis, verdict: the three-step spine, the truthful forward
  button (Continue refuses with the reason on each step; Skip, Done and a
  refusing Done in the feature editors), the headline's three destinations,
  tags chosen by typing (most-used first, narrowing, Enter), the features
  menu with its Added and Not added rows, the publish screen with its
  access modes (and the verdict's stated visibility instead), the verdict's
  own rules as you type (NVDA refused with its market cap, PLAB eligible).
- The card tray and library (the Steelman still parked), a card dragged
  from the tray into the thesis body and onto the video timeline, the card
  editor with three-ink provenance on the cards that carry it, per-card
  Locked or Free, Delete card, and Done that closes and saves the draft.
- The assistant rail on the writer, cards and video screens: Ask AI, the
  six actions, Devil's Advocate, the fact-check panel, Visualize selection,
  Templates. The fact-check is offered on the publish screen and is never
  what publish refuses for (the disclosures are).
- The video editor: trim by dragging the brass ends, the cover picked from
  twelve frames or an uploaded image, text overlays in three sizes, visual
  overlays (chart, card, Visualize, image) over the picture or full frame,
  the size and opacity sliders.
- The status line (Nothing to save yet, Unsaved changes, Saving, Not saved
  with the reason), the autosave on a screen change, the leave dialog with
  its three choices on an in-app link, and the browser's own prompt on a
  reload with unsaved work.
- Editing a live piece: the banner, Save changes in the header, the locked
  call and clip rows on the menu, and the EDITED flag in the Publications
  list.
- The Publications list: a draft deletes; a live piece with a call archives
  and cannot be deleted; a live piece without a call archives or deletes
  (after typing DELETE); an archived piece restores.

**Verified in code only, needs a signed-in session to see end to end:** card
ids surviving a save (the server updates a card by the id the client
holds), the EDITED marker on the publication page itself, the actual
delete, archive and restore, the fact-check's result, and the upload at
publish.

**Seen and left alone.** Adding a chart overlay in the video editor makes
TradingView's own embed script log a "querySelector of null" error in the
browser console once, in development only (React mounts the widget twice
there); nothing on screen is affected. In the toolbox rail a card whose
title is long ("Kill switch" beside its CREATOR EST. chip) wraps its chip
onto two lines at the rail's 248px; the rail is being rethought (below).

**Open question, not built:** the desktop toolbox rail was designed for the
old always-on workspace and now sits beside a three-step spine, showing an
empty card tray on the video chooser and on a live piece's read-only clip
screen. A proposal is with Bar; see `docs/COMPOSE.md` once decided.

**What needs Krisi**

Nothing new. The 2026-09-16 list stands: the visibility flip at resolution,
gating `predictions` for open verdicts, `market_cap` coverage, migrations
0064 and 0065.

---

## 2026-09-16 — Compose: four publication types, a three-step spine, the verdict

**For someone using the site**

- **Compose opens by asking what you are publishing.** Four types described
  by what they are for, not by file format: a Video (reach people who don't
  know you; the only type on the Feed), a Brief (stay present between big
  pieces), a Thesis (prove you are worth paying for) and a Verdict (make a
  call only the market can settle). Each card says who sees it. On a phone
  all four fit on the screen without scrolling; tap one for the detail.
- **Your drafts are on that first screen.** Type, headline, when you last
  touched it, and how far along it is, with Resume. A draft opens at the
  step you stopped on.
- **Every type is three steps, then publish.** The content (a clip, a take,
  a report, or a call), the headline, the tags. The old seven-step sequence
  with optional steps in the middle is gone. The forward button still tells
  the truth: Continue, and it refuses with the reason when a step is not
  done; in an optional feature it reads Skip when empty, Done when
  complete, and Done that names what is missing when half done.
- **The headline shows where it travels.** Under the field: the line as a
  Today row, an inbox line and a pasted link.
- **Optional things are a menu on the publish screen, never steps.** A
  video can add a call, cards and a full thesis; a brief or a thesis can add
  a call and cards; a verdict can add cards, a video and written text. Each
  row says whether it has been added; opening one goes into its editor and
  Done brings you back.
- **The verdict has its own rules, explained as you type.** Equities only,
  under a $2B market cap: the name's market cap sits beside it, a tick says
  it is eligible, and a name that is too large, a macro instrument (gold,
  oil, yields, bitcoin) or a name with no market cap on file is refused in
  plain words. Long or short, a target price, and a horizon between 7 and
  180 days on a slider with its resolution date. One verdict per rolling
  thirty days: once used, the picker and the call screen say when the next
  one unlocks; the draft still saves.
- **A verdict's visibility is stated, not offered.** Subscribers-only while
  the call is open, public when the market resolves it, and a plain note of
  what the site does today (below), so nothing pretends.
- **Tags are chosen by typing.** The most-used tags come first; typing
  narrows the list; arrows, Enter and Escape work.
- **Type labels changed everywhere.** What was CALL, RESEARCH and NOTE on a
  publication now reads VERDICT, THESIS and BRIEF (VIDEO is unchanged).
- **The header on Compose** is the way back to Studio, the wordmark, the
  type, and the draft's save state on the right. There is no Publish button
  in it: the spine leads to the publish screen.

Nothing behind the screens changed: the card tray and library, dragging a
card into the text or onto the timeline, card identity across saves, the
assistant, three-ink provenance, per-card locking, the recorder, the upload
path, edit markers on published work and delete-versus-archive are as they
were. The thesis writer, the video-to-thesis hand-off and the rebuilt video
editor come in the next batch.

**For Krisi**

- **What the backend supports today, without any change from you.** The
  four types store as the four `content_type` values already in the enum
  (`video`, `short_post` = brief, `research` = thesis, `call` = verdict).
  The verdict's completeness, direction, target, horizon (7 to 180),
  equities-only and under-$2B checks and the one-per-rolling-30-days limit
  all run at publish in `src/lib/reports/publish-report.ts`
  (`enforceVerdictRules`), reading `tickers.market_cap` and the author's
  own published verdicts. A verdict is forced to `access = subscribers`.
- **Market cap has to be on file.** The under-$2B check refuses a listing
  whose `tickers.market_cap` is null rather than guessing. That column is
  filled by the ticker metrics refresh (`/api/cron/refresh-ticker-metrics`,
  `npm run refresh:metrics`); please confirm it is running on a schedule
  and covers the small caps, or every verdict on a name it has not reached
  will be refused with "no market cap on file".
- **The visibility flip does not exist, and the call is not gated.** Two
  things the verdict needs and the site cannot do yet: (1) a visibility
  state that flips from subscribers-only to public automatically when the
  resolution engine settles the call (`gradeDuePredictions` is the place;
  it should set the report public and the publication should then land in
  Today's Verdicts band); (2) gating the call itself while open. Today
  `predictions_read` (migration 0036) lets anyone read the ticker,
  direction and target of a published report, and only `report_bodies` is
  gated. The publish screen says both plainly. Until (1) lands, a verdict
  stays subscribers-only after resolution unless the analyst changes it.
- **Migration 0065** (`supabase/migrations/0065_draft_call_fields.sql`)
  adds `reports.draft_direction`, `draft_target_price` and
  `draft_horizon_days`. Compose writes them in their own statement after
  the draft row and carries on if they are missing, saying so on the call
  screen; apply it and reopened drafts keep their whole call. **Please also
  confirm whether 0064 (`reports.video_edit`) landed**; the code still
  degrades without it.
- **A DB-level rate limit would be safer** than the application check: a
  unique partial index or a trigger on `reports` for `type = 'call'`
  published within 30 days of another by the same author. Not required for
  the screens to work.
- **Coming next batch, worth knowing now:** a link from a publication to a
  thesis publication (`linked_report_id` exists; publishing a video should
  publish an attached draft thesis with it, and link rather than copy a
  published one).

---

## 2026-09-15 — Home-screen app: icons, install, and same-origin returns

**For someone using the site**

- **Add to Home Screen uses real app icons.** 192 and 512 masks, plus the Apple
  touch icon, so the home-screen tile is the colonnade on paper, not a Safari
  screenshot.
- **Install once, then the strip goes away.** After Chrome's install event, the
  hint stays dismissed. It still only shows in the browser, after cookie
  consent, never inside the installed window.
- **An installed window uses the full screen.** The Feed height follows the
  real viewport, not the shorter browser viewport, so the clip is not letterboxed
  under missing chrome.

**For Krisi**

- No schema change. Google and Apple OAuth, and PayPal return URLs, must keep
  listing the production HTTPS origin so a standalone window gets the session
  back instead of a leftover Safari tab. The worker still never caches clips.

---

## 2026-09-09 — Pause while recording, and the tab lens slows down

**For someone using the site**

- **You can pause a recording.** A pause ring sits beside stop in the
  Compose recorder. Pausing holds the take with the camera still on and the
  clock frozen; resume carries on in the same take, and the gap is simply
  not in the clip. Stopping while paused ends the take at the pause.
- **The tab bar's highlight moves at the pace of the reference.** It was
  snapping across in a quarter of a second; it now eases out of one tab and
  into the next in about a third, as in the recording.

**For Krisi**

- No schema change. Pause uses the browser's own recorder pause, which
  Chrome, Firefox and Safari 14.1 and later all have.

---

## 2026-09-09 — Tab bar: the capsule fits, and Today runs under the glass

**For someone using the site**

- **The current-tab capsule hugs its icon and label.** It was a block nearly
  as tall as the bar with the label pressed against its sides. It is now
  sized by what it marks, with the same air all round, and sits inset from
  the edge of the glass, the way Instagram marks the current tab. The labels
  are a touch smaller so the widest one, Markets, still fits its fifth of the
  bar on a 390px phone.
- **Today scrolls behind the bar like everything else.** Its column stopped
  short of the bottom and left a strip of blank paper under the glass. The
  column now runs the full height and its own bottom padding keeps the last
  item clear of the bar. The same rule applies to a publication's page and
  the branding studio on a phone.
- **The bar now copies the iOS 26 tab bar, proportions and movement.** From
  the Investing.com recording, measured in pixels: 20px side insets, a 58px
  pill, big icons over small labels, and the current tab marked by a
  translucent grey rounded rectangle that is nearly the whole slot, the same
  size for every tab and centred on its icon, a shade darker than the glass
  so it reads clearly. Tap another tab and it slides across in about a
  third of a second, easing out of one slot and into the next,
  stretching on the way and settling on arrival; it sets off the moment you
  tap, before the page has changed. Paper fill at 55% over a heavier blur.
  Reduced motion: it jumps.
- **The "Add to Home Screen" hint no longer covers the tab bar.** On an
  iPhone it sat on top of the bar until dismissed, and every tab under it
  was untappable. It now sits above the bar.
- **The Feed already ran under the bar.** Checked in Chrome and WebKit: the
  clip reaches the bottom edge of the screen. A paper-coloured card placed
  low in a clip shows through the glass as a pale band; that is the clip,
  not a strip.

**For Krisi**

- No schema change. `frameHeight` now counts a frame's own negative bottom
  margin, which is how `<ScrollFrame>` reclaims the tab clearance.

---

## 2026-09-09 — Glass tab bar, and recording a clip in Compose

**For someone using the site**

- **The phone tab bar is frosted glass and floats.** It used to be a solid
  paper pill sitting on a blank strip, with the Feed stopping above it. Now
  the page runs the full height underneath it and shows through, blurred and
  tinted warm; on the Feed the clip itself passes beneath the bar. The tab
  you are on is a filled ink capsule. It still shrinks when you scroll down
  and comes back when you scroll up. A browser that cannot blur gets a solid
  paper pill, never a see-through one. Every list still scrolls its last row
  clear of the bar.
- **You can record a clip in Compose, not only upload one.** The Video step
  offers Record with your camera beside the upload box. It explains why the
  camera is needed before asking, shows a portrait live preview, a shutter,
  a REC clock with the time left, and a review of the take with Record again
  or Use this clip. If you refuse the camera, or the device has none, it
  says so and offers upload instead. The take then goes through exactly what
  an uploaded file does: trim, cover, overlays, and the upload at publish.
- **Where recording works.** Chrome, Edge, Firefox, and Safari 14.1 or iOS
  14.5 and later, on the real `https://` site. Chrome and Firefox save WebM,
  Safari saves MP4; both play once processed. A browser that cannot record
  simply does not show the Record choice.
- **Coloured borders that were written but never drew now draw.** A global
  rule that sets the default hairline sat outside Tailwind's layers, which
  let it beat every `border-white`, `border-transparent` and
  `border-[var(--ink)]` in the app: 108 of them across 53 files were silently
  rendering as the hairline. Found because the recorder's shutter ring came
  out grey. The rule now lives in the base layer, so each of those borders
  shows as its author wrote it: white rings on the Feed's action buttons, no
  border on locked steps in Compose, ink on a hovered upload box. Worth a
  walk through the site for anything that now looks different.
- The dev fixture of the Feed now marks Feed as the current tab.

**For Krisi**

- No schema change and no new endpoint: a recorded clip uploads through the
  existing `/api/creator/videos/upload` and Bunny TUS path, as a `.webm` or
  `.mp4` file. Bunny transcodes both; worth a glance at the first real WebM
  from Chrome to confirm the processing status flips to ready.
- The Feed's snap height no longer subtracts `--tab-h`; its wrapper carries
  `.breakout-under-tabs`. Any new full-bleed phone surface should pad its
  own last row with `--tab-h` before using that class.

---

## 2026-09-09 — Markets tape rebuilt like Yahoo Finance

**For someone using the site**

- **The ticker chart is one area chart, not a pile of lines.** The old SVG
  drew a jagged ink line, a loud grid, and a dashed target for every open
  call. Initials stacked on the same price and became unreadable. The tape is
  now TradingView Lightweight Charts: a filled area in up/down colour, a
  quiet horizontal grid, last price dashed on the right, and a hover that
  shows date, open, high, low, close.
- **HIT and MISS are small dots on the line.** HIT is verdigris, MISS rust,
  NEAR brass. Open calls are a small ink dot at lock. Two calls on the same
  session share a seat. The ceremonial seal stays on call cards.
- **Advanced opens TradingView's full widget.** Same idea as Yahoo's
  Advanced Chart: the default tape stays light; the widget is opt-in.
- **Company names no longer trail a hyphen.** "NVIDIA Corporation -" was a
  leftover from the quote feed.

**For Krisi**

- Still no Charting Library license, so custom shapes cannot be drawn inside
  TradingView's iframe. Lightweight Charts is TradingView's public library
  and is what can take our HIT/MISS markers. No schema change.

---

## 2026-09-09 — Follow, tab bar, and TradingView tapes

**For someone using the site**

- **Follow is easier to see.** On the Feed it is a solid paper chip on the
  clip, not a faint outline. On profiles, Today, and ticker pills it is a
  solid ink button until you already follow, then a quieter Following state.
- **The phone tab bar is easier to see.** The active tab is a filled ink chip,
  the icons and labels are larger, the pill has a stronger border, and it
  shrinks less when you scroll.
- **Markets charts come from TradingView.** The ticker, fund, and macro pages
  show TradingView's live tape. Stoa calls sit on a record strip under it as
  small dots, like Yahoo Finance events: HIT in green, MISS in rust, NEAR in
  brass, with the locked entry as a hollow ring. The ceremonial seal stays on
  call cards; it no longer piles on the plot.
- **Evidence chart cards use TradingView too.** A chart card loads the
  TradingView widget. A compare line still uses TradingView Lightweight Charts,
  because the widget cannot overlay a second symbol.

**For Krisi**

- TradingView's Charting Library (the licensed, self-hosted Advanced Charts
  API) is not in this repo, so we cannot draw custom shapes inside their
  iframe. The public Advanced Chart widget supplies the tape. HIT / MISS dots
  stay on Stoa's record strip. No schema change.

---

## 2026-09-08 — The Write headline can be typed after Video

**For someone using the site**

- **The headline field on Write is usable.** On a Video publication the first step
  is the clip, and Write is the second. The headline box was being sized while
  it was still hidden, which set its height to nothing, so tapping it did
  nothing. The line under it (the dek) still worked, which made it look as if
  only the second headline could be written. The headline is measured when
  Write actually opens.

---

## 2026-09-08 — The Feed scrolls again in Chrome and Safari

**For someone using the site**

- **The Feed moves past the first video.** In Chrome and Safari (desktop and phone), a wheel
  or a swipe that started on the video went nowhere when the publication carried evidence
  cards; the reader had to scroll from the paper beside the card, or use Firefox. The cause was
  one CSS rule: the sideways evidence track was told not to chain scrolling on either axis,
  and those two browsers honour that on the vertical axis even though the track cannot scroll
  vertically, so the gesture died in the track instead of reaching the reader. Whether a given
  person hit it depended on which publication their personalised order put first: one with
  cards stuck at once, one without scrolled until the next publication with cards. The track
  is now contained sideways only.
- **The Feed's height is measured, not assumed.** It used to be computed from the viewport
  and the nav and tab-bar tokens, which were a pixel off (the nav's border) and can be wrong
  in other ways on other devices. The surface now measures the room its scroller gives it,
  the way Compose and Today already do, and keeps the computed height only as the first
  paint's guess and as the fallback when a measurement is too small to be a reader. In a
  browser that lacks the small-viewport unit the shell used to have no height at all; it now
  falls back to the plain viewport.
- **Not the cause, ruled out:** the service worker. It caches only content-hashed static
  files and fetches every page from the network, so it cannot serve a stale build.

**Found while in there**

- The same "contain both axes" rule sat under four other sideways scrollers: the Markets
  tables, the statement and estimates tables in the editor, and the overlay strip in Compose.
  A wheel or swipe over a wide table would not scroll the page in Chrome or Safari. All four
  use the new `.scroll-area-x`.
- `/dev/feed` mounted the Feed bare in a scrolling window, so it could not show how the Feed
  and the page's scroller relate. It now mounts inside a copy of the app shell
  (`src/app/dev/_app-shell.tsx`), like the real page.

**What needs Krisi**

- Nothing: no schema, no dashboard. If anyone still sees the old behaviour after the deploy,
  a hard reload is enough; there is no stale build to clear.

---

## 2026-09-07 — Eleven fixes: sign-in after confirming, the discussion, drafts, overlays, saving

**For someone using the site**

- **Confirming your email signs you in.** The confirmation link now lands on Today with a
  session, from any browser or device. Before, the app never told Supabase where to send
  people and had no route that could turn the link into a session, so someone who had just
  proved they own the address and chosen a password had to sign in again. The page after
  sign-up now says to check the inbox instead of saying "Welcome back".
- **Auth emails in Stoa's voice.** Two templates in `docs/email-templates/` (confirmation,
  password reset) with the paste-in instructions in the README there: table layout, inline
  styles, wordmark, serif headline, mono labels, one button. Their links go straight to
  Stoa's own confirm route with a one-time token, so they work without the sign-up tab.
- **A password can be reset.** There was no way at all: no "Forgot password?" link, no page
  to set a new one, a disabled button in Settings. `/forgot-password` sends the link,
  `/reset-password` sets the password while signed in, and Settings' button now goes there.
- **One discussion everywhere.** The discussion under a publication has what the Feed's
  had: reply one level deep, like (shown as on when it is yours), delete your own comment
  after a one-line confirmation, and the AUTHOR tag on the analyst's own words. Both are one
  component now. The backend already allowed likes and self-deletion; the like action existed
  and was wired to nothing. A comment other readers have replied to cannot be deleted, so a
  deletion never takes someone else's words with it.
- **Google sign-in: no code change.** The string Google needs is
  `https://cqhenicrfdkbsshyszex.supabase.co/auth/v1/callback`; the app sends Supabase
  `https://www.stoamarket.ai/auth/callback?next=%2Fhome`. Details in the batch report.
- **Drafts delete, they do not promote.** A draft row offers Delete with a plain confirmation
  and no typed word; Promote and Archive stay on published work. The archive dialog no longer
  claims Stoa cannot delete a published report.
- **The fact-check is a bonus.** Publish no longer waits for it; the panel and its result stay.
- **Overlays reach the published video.** Confirmed: they lived only in the browser tab. The
  edit is now stored with the publication and drawn by Stoa's player, from the same renderer
  as "Preview as it will publish". The editor says plainly that they show on Stoa and not in a
  copy shared elsewhere; the "permanent once published" promise is gone.
- **An uploading clip never reads as no video.** The report page, Today and the profile show a
  processing frame in the video's place, with how long it has been and that you can leave.
- **Saving looks after itself.** No Save draft button. A status line beside each step's
  Continue always says the truth: unsaved changes, saving, saved (and when), or not saved and
  why. Any change counts, including the headline, the call, the tags and the video edit, which
  the timer used to ignore. The draft also saves on every step change and when the tab hides.
  Leaving with unsaved work gets the browser's own prompt on a reload or close, and a dialog
  (save and leave, leave without saving, stay) on any of the app's own links.
- **The Feed's closing card is honest and works.** A free publication ends on "Read the full
  report" with no lock; a paid or members-only one keeps the unlock card. Both are real links
  to the report page. The old button was a styled span that went nowhere for everyone.
- **Today's sidebar follows work.** Follow shows on any creator or ticker you do not follow, in
  Trending and Popular, and never on Memberships, Following or Your tickers. A follow sticks,
  the row stays in place, and the ticker list no longer empties on a follow. Unfollow is a tap
  on a ticker's chip (its sheet) or the analyst's profile.

**Found while in there**

- Feed comments never notified the analyst; the AUTHOR tag was decided by handle on one
  surface and by id on the other. The Publications row's actions did not fit a phone and only
  appeared on hover. The list row's follow was a toggle, so a stale row could unfollow. The
  watchlist reconcile ran once per row on the page and could write a fresh follow away. The
  site's fallback URL was `stoa.app`, which does not resolve; it is `www.stoamarket.ai` now.

**What needs Krisi**

- **Migration 0064** adds `reports.video_edit`. Until it is applied a draft still saves (the
  overlays are written in their own statement and the failure is reported in a toast), and a
  publish that carries overlays is refused with a plain reason rather than shipped bare.
- **Supabase dashboard**: paste the two email templates, set Site URL to
  `https://www.stoamarket.ai`, and add the `/auth/callback` and `/auth/confirm` redirect URLs
  (see `docs/email-templates/README.md`). Register the Google redirect URI above in Google
  Cloud. Check that Vercel's `NEXT_PUBLIC_SITE_URL` is `https://www.stoamarket.ai`.
- **Comment deletion is a hard delete** (there is no tombstone column). A parent with others'
  replies is refused for that reason; a `deleted_at` column would let it be greyed instead.

---

## 2026-09-06 — A card keeps its identity across saves

**For someone using the site**

- **A card placed in the thesis or on the timeline stays placed after you come back.** Every
  save used to delete the publication's card rows and insert the deck again, so the database
  minted new keys each time. A placement stores only the card's key, so on the next open the
  figure in the prose read "Card no longer in the deck" and the overlay on the track had lost its
  card. Silent, and it hit anyone who placed a card and returned to the draft. A card's key is
  now minted the moment the card is made and is the row's key from then on: a save updates the
  rows the publication already holds, inserts new cards, and deletes only the ones you removed.
- Nothing changes in what you see while editing; the fix is in what survives a save.

**Found while in there**

- Placements made before this change already point at keys that no longer exist, and there is
  nothing to map them back to. Those figures and overlays have to be placed again once.
- The pinned Unlock card is still rewritten on each save, since its id is a constant rather than
  a key. Nothing is placed by it, so nothing is lost.

**What needs Krisi**

- Nothing. No schema change: the table already had the key, the save just threw it away.

## 2026-09-06 — A failure in one compose step stays in that step

**For someone using the site**

- **A step that fails to draw no longer throws you back to the start.** Before this, any
  rendering error anywhere in compose fell through to the page-level "Something broke on our
  side" panel, and its Try again remounted the whole workspace at step one, discarding
  everything held in memory: the chosen clip, the trim, the overlays, the call's direction and
  target, and your place in the sequence. Each step's content now sits inside its own boundary.
  A failure shows a panel in place of that step only, in plain words, with a **Redraw this
  step** button; the header, the step tracker, the toolbox, the other steps and everything they
  hold stay exactly where they were. The card editor has the same boundary inside its dialog.
- **Redrawing keeps the work.** The write step is reseeded with the latest words rather than the
  last save, and the video step comes back with the same clip rather than a bare poster, because
  the chosen clip's picture is now held by the workspace rather than the step.

**About the report that adding a card from the toolbox while editing the video throws the
creator back to step one**

- Not reproduced on the fixture. Every route was driven at 1440 and 390: the toolbox's Add a
  card, the phone-width drawer, the timeline's Card button, dragging a card onto the strip,
  and every one of the eight card kinds, each finishing with Done; then a save's router refresh
  replayed from an async server page under a loading boundary (`/dev/compose-refresh`). The
  step and the overlays survived all of it, with nothing in the console.
- What the description does match is a rendering error reaching the route error page, whose
  Try again remounts at step one. That is what the boundary above now prevents, whatever the
  underlying error turns out to be. To find it: on the live site, the console at the moment
  the panel appears, and the card kind and route used, are what is needed. Sentry is
  configured in production and the boundary now reports there too.
- Then two states the fixture never had: a real clip chosen in the Video step (a short video
  generated in the browser and handed to the file picker, so the real video element, frame
  grabbing and cover ran), and a published piece with a clip record and a locked call reopened
  for editing (a new "Published, editing" shape on `/dev/compose`). Adding a card, finishing
  with Done and placing the new card on the picture were clean in both.
- The fixture cannot run a real save (no session), which is the one path the fixture could not
  cover; the refresh it causes was replayed separately and is clean. The two 500s seen during
  testing were that failed save (the card's Done, then the 30-second autosave), which the client
  catches and shows as a toast; on the live site the same call succeeds.

**What is lost if compose does crash outright**

- Anything not yet saved: words since the last autosave (every 30 seconds while dirty, or Save
  draft, or Done on a card), plus everything that is never saved on a draft today: the chosen
  clip, the trim, the overlays, the call's direction, target and horizon. The draft row keeps
  the headline, the words, the cards, the tags and the ticker as of the last save.

**Found while in there**

- The fixture's `/dev` routes now have a loading boundary mirroring the private shell's, so a
  fixture refreshes the way a real page does.
- A dev-only crash switch (`window.__stoaCrashStep`) lets a fixture throw inside any step on
  its next draw. It renders nothing in production.

**What needs Krisi**

- Nothing new. Draft call fields and overlay storage remain the open items from the batch below.

## 2026-09-06 — Compose: the call says what it found, a half-call cannot pass, cards on the video get handles

**For someone using the site**

- **The call step tells you what it recognised.** Type a ticker and, a moment later, a tick
  appears under the field with the company and its exchange (`NVDA · NVIDIA Corporation ·
  NASDAQ`), and the current price is stated to be the level the call will lock at when you
  publish. A typo gets a cross and "was not found". Gold, oil, the Treasury yields and bitcoin
  work the same way under their own symbols (the helper line names them: XAUUSD, USOIL, UKOIL,
  US10Y, BTCUSD); a Treasury tenor says it is quoted as a yield, its target field reads *Target
  yield*, the move to target is in points, and it reminds you that up means bond prices down.
- **A ticker on its own is no longer a call.** The direction used to default to long, so a ticker
  with nothing else sailed through Continue as a complete long call, and worse, went out at
  publish as a publication with no call at all (the server only locks a call when it gets both).
  The direction now starts empty. Continue with a ticker and no direction stays put and says
  "A call needs a direction"; with a symbol still being checked it says to wait; with a symbol
  that resolved to nothing it refuses, because a call on a name that cannot be priced can never
  be graded. The publish button reads the same verdict. Every other step already held this line:
  Skip exists only for a step that is genuinely empty.
- **The Steelman is parked.** The card is an objection paired with your answer, and the system
  meant to supply the objection is not finished, so the surface was shipping ahead of the thing
  that gives it meaning. It is no longer offered in the card library, by intent or by shape.
  Nothing is deleted: any publication that already carries a Steelman card renders exactly as
  before, and a draft holding one can still open it. Parked, not cancelled.
- **Cards have a Done button.** Making or editing a card used to end nowhere: the X, Escape or
  Delete. The editor's footer now ends in a solid **Done**, with one line beside it saying the card
  is saved with the draft and can be reopened from the toolbox or the Cards step any time. Done
  closes and runs the draft save. On a live publication it says to press Save changes to record
  the edit, since saving there is a disclosed act. Delete is still there, but reads as a quiet
  secondary rather than the way out.
- **Cards on the video can be sized and faded.** Select an inset and it grows a brass corner
  handle: drag it to resize, and the box keeps its shape. A Size slider and an Opacity slider sit
  in the selected panel for keyboards and phones. Opacity applies in full frame too, where the
  video shows through.
- **Full frame no longer collides with anything.** It used to replace the picture with a sheet of
  paper and then let text and insets on the same seconds paint over the top. Now the video stays,
  dimmed, the card sits inside it with a small margin and scaled up to read like a slide, and
  anything else on those seconds waits until the full-frame visual is gone. Inset mode is
  unchanged, and the faithful preview shows exactly this.

**Found while in there**

- **A live publication's call step showed editable fields.** The ticker, direction and target
  could be changed and the changes were silently dropped on save. The step now shows the locked
  call as a statement.
- **A draft keeps only its ticker.** Direction, target and horizon are not stored on a draft (the
  `reports` row has no columns for them), so reopening a saved draft loses them and the direction
  now comes back empty. Noted for Krisi below.
- **Listing names carry trailing punctuation** from the exchange feed ("NVIDIA Corporation -").
  Tidied where the call step shows them; the rows themselves are untouched.
- **Typing GOLD finds Gold.com.** GOLD is a real NYSE listing, so the lookup says so; the metal is
  XAUUSD, and the helper line under the field says that too. Same for WTI (W&T Offshore).
- **The attestation card skips most of what the call step now accepts.** It only runs for a
  symbol of one to five letters, optionally `.TA`, so BRK-B and every macro symbol get no
  attestation. Left alone: the lookup already shows the live level, and the attestation's shape
  belongs to the attest-price function.
- **Devil's Advocate stays in the Assistant.** It is an Ask AI prompt that critiques the draft,
  not the Steelman surface, so it was left in place.
- On the fixture, pressing Done on a card runs the draft save, which reports "Sign in to
  continue" because there is no session. Expected there, and not on the real page.

**What needs Krisi**

- **Draft call fields.** A draft should keep its direction, target and horizon between sessions,
  which needs columns (or a versions read) on the draft. Today only the ticker survives.
- **Two more numbers for the burn-in.** A visual overlay may now carry `size` (inset width as a
  fraction of the frame width, 0.20 to 0.84, default 0.46; height at 42/46 of the width) and
  `opacity` (0.2 to 1, default 1). Full frame means: the video dimmed under ink at 62%, the visual
  inside a 4% margin, scaled with the frame, other overlays on the same seconds not painted.
  Overlays are still held in memory only; the pipeline and their storage remain the open item.

## 2026-09-04 — The other three pinned columns get the same fix

**For someone using the site**

- **Today's lists, a report's clip column and the Storefront preview all start
  where their page starts.** Each was pinned 80px down inside the page's
  scrolling column, allowing for a nav that is not inside that column, so each
  sat a band lower than the content beside it. All three now use the same
  frame Compose got in the previous batch: the page fills the room under the
  nav and its columns scroll on their own, so there is nothing to pin and
  nothing to get wrong.
- **The report page's reading-progress line now moves.** It followed the
  document's scroll, and the document never scrolls inside the app, so it had
  never moved. It follows the writing now.
- **On a phone, a report keeps its reading order**: headline, clip, writing,
  trust panels, comments.

**Found while in there**

- The nav's border-and-shadow-on-scroll has the same root-scroll problem as
  the progress line (it animates on the document's scroll) and so has never
  appeared inside the app shell. Left alone: it is cosmetic and belongs to the
  nav, not to these pages.
- A `/dev/branding` fixture now exists, and the private-shell copy the
  fixtures use lives in one place.
- The Storefront's share-link preview built its public link from the browser
  address on the client and as a bare path on the server, so React reported a
  hydration mismatch every time the page opened. It uses the site's canonical
  origin now.

**What needs Krisi**

- Nothing new.

## 2026-09-04 — Compose gets its room, one honest button, and a video editor made for analysts

**For someone using the site**

- **The band under the nav is gone, and the toolbox icons are no longer
  sliced.** Both had one cause: the compose header was pinned inside the
  page's scrolling column, and a pinned element there sits 2rem lower than it
  looks like it should, so the header dropped away from the nav and its
  bottom edge covered the top of the rail. Compose is now a frame that
  measures the room it has and fills it; the header sits at the top and the
  rail and the canvas scroll on their own underneath. Nothing is pinned to
  anything, so this cannot come back.
- **The canvas is a working surface.** It takes the standard page width
  rather than a reading measure, so the timeline, the deck and the publish
  panel have room. Only the write step keeps a measure for the words.
- **The toolbox exists only where it is useful.** On the call, video, tags
  and publish steps there is no rail, not a strip of two icons. It opens on
  write, cards and edit video, where a card can actually be dropped
  somewhere.
- **One button per step, and it tells the truth.** The separate skip buttons
  are gone. Nothing entered on an optional step reads *Skip*; enough entered
  reads *Continue*; something entered but incomplete reads *Continue* and,
  when pressed, says what is missing beside the button ("A target price
  needs a ticker. Add the ticker, or clear the target") and stays put.
  Taking a clip out is its own control beside Replace.
- **The template helper can be taken down**, and stays down on the next
  draft. Templates remain under Assistant.
- **The video editor is rebuilt around how CapCut, Instagram, TikTok and
  Descript work.** One picture above one filmstrip. Trim by dragging the
  gold ends of the strip. Drag text and cards where you want them on the
  picture; type text on the picture. Time anything by dragging the ends of
  its bar under the strip. Controls appear only for the thing you have
  selected; at rest there is play, the strip, and five things to add. The
  cover is a small folded row. Gone: the second track, the zoom slider, the
  frame-step buttons, the always-open settings panel and the three add
  buttons that opened it. Kept: trim, text, visuals with inset and cutaway,
  dragging cards from the toolbox, the faithful preview, and the promise that
  what you preview is exactly what publishes.
- **The headline wraps on a phone** instead of clipping; Enter moves to the
  standfirst.

**Found while in there**

- The dev fixture at `/dev/compose` let the window scroll, which hid the
  pinning bug; it now mounts the workspace inside a copy of the app shell.
- The edit-video step mounted a second card tray beside the timeline,
  duplicating the toolbox. Gone.
- Three other places pin a sticky column at `top-20` inside the app's
  scrolling column, where the nav is not: the Today sidebar, the report
  page's clip column and the branding studio. That leaves a band of 80px
  above them when scrolled rather than clipping anything; left as they are
  because Today's sidebar and the branding studio need a session to load,
  and noted here.
- On the fixture, the connected-piece picker logs a "Sign in to continue"
  error from a server action, which is expected without a session.

**What needs Krisi**

- Nothing new. Overlays are still held in memory only; the burn-in pipeline
  and storage for them remain the open item in the backend brief.

## 2026-09-02 — Compose stops arguing with itself, and two more themes

**For someone using the site**

- **The step tracker no longer hides behind the bar above it.** It was sitting
  in the page while the bar was pinned, so the moment you scrolled the step
  pills slid underneath and only their bottom edges showed. The bar and the
  tracker are now one pinned block, so the tracker is always there and always
  whole.
- **The Video / Research / Post tabs are gone.** They asked you to declare what
  you were making before you had made anything, and then argued with the
  sequence that actually decides it. What you are making is now read off the
  work: a publication with a clip is a video, one without is written. A quiet
  label says which, and there is nothing to set.
- **A video can now carry a written thesis.** The tabs made those two things
  mutually exclusive, which was never the intention. Text belongs to the write
  step and clips to the video step, so a publication can have either, both, or
  neither.
- **Step 1 is no longer a nearly empty page.** In video mode it used to show a
  headline and one line of dek on a very tall canvas, because the writing
  surface belonged to a different tab. It is always there now.
- **The toolbox gets out of the way.** It folds to its icons on the steps that
  do not build anything (the call, tags, publish) and opens again where a card
  deck or the assistant is actually useful. Open or close it yourself and it
  stays that way until you move to another step.
- **Two more themes in Markets.** *Gold's second life* on central bank buying
  and the debasement trade, mixing the metal with the miners and the funds; and
  *The long end* on term premium and what is moving yields, mixing the 5, 10 and
  30-year with the bond funds.
- **A yield now reads as a yield everywhere.** On the tape and in the theme
  tables the Treasury lines print as `4.796%` rather than a bare number sitting
  next to a fund's share price and looking like one.

**Found while auditing the sequence, and fixed**

- Moving between steps scrolled the window, which is not what scrolls inside
  the app, so a new step's heading stayed tucked under the pinned header.
- The note beside "Upload an image" could not wrap and was being squeezed into
  a one-word-wide column.
- On a phone the **Publish** button was pushed off the end of the bar, and the
  headline was set at a size a 390px screen could not hold.
- The publish gate still said "run the fact-check in Assistant" after the
  fact-check moved onto the publish step.

**What needs Krisi**

- Nothing new. Migrations `0062` and `0063` from the previous batch are still
  written and still unapplied.
- **New Posts cannot be created from Compose any more**, because the tab was the
  only way to start one. Existing Posts are untouched: they keep their own
  canvas and their character limit, and nothing converts them. There is an
  unwired `postNote()` server action that is the natural home for a quick-note
  composer if notes are wanted back as a first-class thing.

## 2026-09-01 — Compose leads you through it, edits are shown in public, and gold and oil become things you can call

**For someone using the site**

- **Compose walks you through it now, one step at a time.** It used to put
  everything on screen at once, which sounds generous and worked out as
  neglect: the optional parts were invisible and got skipped, evidence cards
  most of all. The order is the order you actually think in: write it, say what
  you are claiming, show the evidence, add the clip, edit the clip, tag it,
  send it out. The first time through it guides and a step you have not reached
  is locked; once you reach the end you can jump anywhere. Each step says
  whether it is done, empty, or safe to leave alone.
- **Cards get an actual invitation.** On an empty deck the cards step explains
  what a card is and what it does for a reader, and offers one obvious button
  to make the first one, plus one to draft them from what you have already
  written. This is the step that was being missed.
- **Skipping the video is a real choice.** A video publication with no clip
  cannot publish, so a plain skip used to walk you into a wall three steps
  later. "Continue without a video" now turns the piece into the written
  publication it has become, keeps everything you have written, and says so on
  the button.
- **Nothing was taken away.** The card tray and its library, dragging a card
  into your text or onto the timeline, the assistant, the provenance marks, the
  per-card locking, the burn-in warning, the format-switch warning and the
  video upload all work as before. The Publish details drawer is gone, because
  Publish is a step and a second panel with the same controls on it was the
  problem.
- **A published report can be edited, and the reader is told.** The headline,
  the standfirst, the thesis, the cards and the tags can all be corrected after
  publication. Every edit puts a small EDITED mark next to the byline; opening
  it says which parts changed and when. It is brass rather than red on purpose:
  correcting yourself in the open is the right thing to do and should not look
  like being caught.
- **The call still cannot be edited. Ever.** Ticker, direction, entry price,
  target, horizon and the resolution stay exactly as published. The mark opens
  by saying so.
- **A publication with no call can be deleted properly.** Not just hidden. If
  it carries a call, Delete is not offered at all and Archive is the only
  option, with the existing copy about the call staying on the record. Delete
  is irreversible and the confirmation says so plainly, in red, and asks you to
  type the word.
- **Gold, oil, Treasuries and bitcoin are now instruments you can call.** Each
  has its own page with the annotated chart, appears in search, shows on the
  tape, and works as a ticker in the call block. Searching "gold" or "oil" or
  "treasuries" finds them.
- **A new theme: the Iran conflict.** Crude, gold, the defence primes and the
  tanker owners, with the risk premium as the thread connecting them.

**What needs Krisi**

- **Two migrations are written and NOT applied.** There is no Supabase CLI, no
  access token and no SQL path to the project from this machine, so they were
  left for him rather than forced through.
  - `0062_delete_callless_publication.sql` permits an author to delete their own
    published or archived report **only when no `predictions` row points at it**,
    and lets that delete cascade to the body and the fact-check claims. It still
    refuses to delete anything carrying a call, at any status, and does not touch
    `prevent_prediction_delete` or any resolution.
  - `0063_public_edit_markers.sql` adds the `report_edits` table (publicly
    readable, insert-only, no update or delete policy at all) and loosens the
    lock so `title`, `summary`, `content_hash` and the body can change after
    publish. It still freezes `ticker`, `type`, `access`, `price`, `locked_at`
    and any return to draft, and does not touch `prevent_prediction_terms_edit`,
    so the call and its resolution stay frozen.
  - `content_hash` is deliberately allowed to move: it attests to what is
    actually published, and freezing it across an edit would leave it attesting
    to text that no longer exists.
- **Until they are applied**, the delete dialog and the edit save will be
  refused by the database and will report that refusal; the EDITED mark has no
  table to read and simply does not render. Nothing fails silently.
- **The 2-year Treasury is deliberately absent.** The data provider has no clean
  yield series for it, so it was left out rather than shown broken. Gold, WTI,
  Brent, the 5/10/30-year yields and bitcoin were each checked against the live
  provider and all return both quotes and chart history.

---

## 2026-09-01 — A published video actually arrives, cards reach the reader, and the phone chrome is rebuilt

**For someone using the site**

- **A video chosen in Compose now actually reaches the host.** Every upload from
  the UI has been failing silently. The browser set one header twice and the
  host rejected the transfer, so the video record was created with zero bytes
  behind it and the publication had nothing to play. The error that would have
  said so was wiped by an immediate redirect. Fixed, verified against the host
  from a real browser, and a failed upload now stays on screen and says why.
- **A finished video goes live on its own.** Nothing was promoting a clip once
  the host finished processing it: only one provider webhook has ever reached
  us, and every clip that ever went live was promoted by hand. A clip is now
  reconciled by the publication page itself when it is opened, by the webhook,
  and by a daily sweep behind both, so no single missed delivery can strand a
  video. A
  clip that lands ready under a published report is also marked live, which the
  compose path never did.
- **Evidence cards appear on the publication.** They were stored correctly and
  the page simply never rendered them. They now read as a strip above the
  thesis, and look the same as they do in the Feed. Profile and Today keep
  showing the CARDS badge, which is by design.
- **An image on a card is now uploaded.** The picker only made a preview that
  lived inside the tab that created it, so the card saved a link to nothing.
  This is why cards appeared to save correctly and then showed no picture.
- **An archived publication says it is archived**, in the Publications list and
  on the publication itself, with Restore where the bad news is. It used to look
  identical to a live one.
- **The phone top bar carries actions instead of a hamburger.** Wordmark, then
  search, Compose, Inbox with an unread dot, and the avatar. Nothing became
  unreachable: the four surfaces were already in the bottom bar, and Settings
  and Sign out are in the Account group the avatar leads to.
- **The bottom bar is a floating pill** inset from the edges, with the page
  visible behind and around it, and it shrinks to 80% as you scroll down and
  comes back as you scroll up. It cannot flicker on a resting thumb, and page
  bottoms now reserve room so the last row is never underneath it.
- **Two overlaps found auditing every surface at 390.** Resolved-call seals on
  an instrument chart stacked into an unreadable pile when calls resolved close
  together; they now take the nearest clear seat inside the plot. The
  Publications list printed NOTE twice.

**What needs Krisi's attention**

- **The Bunny webhook is still not registered.** Only one delivery has ever been
  processed, back on 22 August. The reconcile sweep means a video no longer
  depends on it, but the work is now carried by the reconcile-on-view path,
  with only a daily sweep behind it: a sub-daily cron is rejected on this
  Vercel plan and fails the deployment outright. So a clip nobody opens can sit
  unpromoted for up to a day. Registering the webhook against
  `/api/webhooks/bunny-stream?secret=...` makes it immediate and makes both
  fallbacks redundant.
- **The reported Feed overlap was not a layout fault.** With the video hidden,
  the dateline and the chips sit cleanly apart and the DOM holds exactly one
  chip pair. The second pair is inside the demo clips, which show a trading UI
  with their own tickers and LONG/SHORT chips in the same corner and style as
  ours. The scrim is stronger so ours reads as chrome, but real analyst video
  will carry whatever it carries, and this is worth knowing before reading a
  screenshot as a bug.
- **The demo clips are misleading in screenshots** for the same reason. Any
  review of Feed, Explore or Today layout using them should assume tickers and
  chips in the frame are the video, not the product.
- **Bar's own stuck video is not recoverable**: zero bytes reached the host, so
  the file only ever existed on his device. It needs re-uploading.
- **Left unfixed, deliberately:** the studio Publications list does not include
  CARDS in its content badge the way Profile and Today do (it would need a
  cards query per row), and `docs/MOTION.md` §A.4 still says nav must not
  animate, which the shrink-on-scroll bar is now a named exception to.

---

## 2026-09-01 — Composing a publication keeps what you wrote, and you can take one down

**For someone using the site**

- **A headline you type is no longer thrown away.** Publishing as a Post stores
  no headline and no body, so switching format to Post after writing threw both
  away on the next save, without a word. Publishing then locked that loss in.
  The switch now names exactly what it is about to drop and waits for an answer.
  This is what left a report reading "Untitled" with its writing gone.
- **The video you choose in Compose is actually uploaded.** The video rung let a
  creator pick a file, trim it, place overlays and choose a thumbnail while
  holding nothing but a preview URL inside the browser tab. No upload was ever
  started and no clip row was ever created, so the video could not appear on the
  published report. Compose now locks the report, uploads the clip, and then
  opens it. If the upload fails the report is still published and says so, rather
  than reading as a failed publish.
- **A Post shows its text in Publications instead of "Untitled".** The list read
  only the headline, which a Post never has. It now falls back to the post's own
  words, the way the public page already did.
- **Edit no longer leads to a not-found page.** Every publication offered Edit,
  but the compose route only ever loaded drafts, so Edit on anything published
  returned a 404. Published reports are locked in the database and genuinely
  cannot be edited, so Edit is now offered only on drafts, and the old URL sends
  you to the report instead of a dead end.
- **A publication can be archived.** There was no way to remove one at all.
  Archiving takes it off the Feed, Explore, search and your public profile, and
  it can be restored at any time. Archived work stays in your own Publications
  under an ARCHIVED filter.
- **Archiving is not a delete, and the dialog says so.** Stoa cannot delete a
  published report: the record, its text, its timestamp and its content hash stay
  exactly as published, and the archive is written to the audit log. **If the
  publication has a locked call, that call stays on your track record, keeps
  counting toward your accuracy and still resolves on its horizon date.** The
  dialog states this outright when a call is attached, so archiving cannot be
  mistaken for a way to bury a miss.

**Worth knowing**

- The three problems reported were all pre-existing, none of them caused by the
  recent Feed and video work. The lost headline and the broken Edit both date to
  the compose editor built on 30 June. The video was orphaned on 16 August, when
  the Publications rebuild replaced the list that carried the working "Add video"
  button; the rung added on 18 August looked like an uploader but was never
  wired to one. Archiving had simply never been built.
- The 455 seeded demo publications were written straight to the database, so
  none of this ever showed on them. It only affected publications composed
  through the interface.

**For Krisi**

- `StudioPublishedList` in `src/components/studio/studio-published-list.tsx` is
  dead code and is the only other place that carried the video upload flow.
  Nothing renders it. It should either come back deliberately or be deleted.
- The archive round trip was verified read-only against production data: 321 of
  400 sampled archived reports carry a locked call, and the track-record query
  still returns them, including a resolved miss. Writing to production was
  blocked by the sandbox, so the archive and restore actions themselves have not
  been exercised against the live database.
- `saveDraft` in `src/app/actions/reports.ts` ignores the error from its UPDATE
  branch, so a rejected draft save reports success. Left alone here because it
  was not one of the three reported problems, but it hides real failures.

---

## 2026-08-25 — Today shows its video, and the Feed can be swiped again

**For someone using the site**

- **Today leans towards publications you can watch.** Where a band decides what
  to show, a publication with a ready clip now counts for more. It is a
  preference and not a rule: a strong written report still leads the page when
  it is genuinely the strongest, and no band can turn into a wall of video.
  At most 70% of any band is video, and that is checked as the band fills, not
  just at the end, so the five items a phone shows of Trending Now are mixed
  too rather than five videos in a row.
- **The bands that were text-only now show the clip.** 112 publications have a
  ready clip and most of Today was not showing them. The three stories beside
  the lead, Trending Now, and the smaller items in a theme cluster all carry a
  thumbnail now. The lead and Your Desk already did.
- **A publication with no video still gets no image area at all.** Not a
  coloured square, not an empty frame: the headline simply starts at the top,
  the way a written report reads everywhere else. Nothing autoplays on Today.
- **Verdicts and Market news deliberately stay without pictures.** A verdict is
  a call the market graded and the seal is its image; the wire is not Stoa
  video.
- **Swiping sideways in the Feed works.** It never did on a phone. The evidence
  cards behind each clip, up to nine of them including the unlock, could only be
  reached through two small arrows on the frame, because the strip they live on
  was locked. Now a finger moves through them, and up and down still moves
  between publications.
- **The two directions no longer get in each other's way.** A sideways swipe
  moves through the evidence, an up-or-down swipe moves to the next publication,
  and a slightly diagonal one goes wherever it was mostly heading instead of
  doing nothing. Both snap cleanly and neither drags the page behind it.
- **The scrollbars are gone from the Feed.** A thin grey bar was sitting on the
  right edge of the reader, and a second one appeared across the video the
  moment the cards became swipeable.

**Checked on a phone-sized screen, not just built**

- **Explore's ticker and sector filters with the keyboard open.** The panel
  resizes to the space the keyboard leaves, the field stays at the top and the
  results stay visible and scrollable underneath. Typing narrows the list and it
  stays above the keyboard. Working as intended, no change needed.
- **The report page's video docking.** Start a clip, scroll into the writing,
  and it shrinks to the bottom-right corner and keeps playing, with a way back
  to its place in the page and a way to stop it. The page does not jump, because
  the space it left holds its height. Working as intended, no change needed.

**Needs Krisi's attention**

- Nothing schema-side. This batch is presentation and gesture handling only.

**Deliberately not done**

- **Your Desk still shows newest first.** It is the reader's own memberships and
  follows, and reordering someone's own subscriptions by format is a different
  kind of decision from ranking the public page. Say the word and it can take
  the same lean as the rest.
- **Real finger momentum on a physical phone was not exercised.** There is no
  device or iOS simulator on this machine, and the browser used for checking
  fires a touch-start but no touch-move, so a genuine drag could not be
  performed. What was verified instead is the mechanism the gestures run on:
  each container scrolls on exactly one axis, both snap exactly onto a card or
  a publication from any partial position, panning one axis does not move the
  other, and the pager follows a hand-panned track. Momentum and the browser's
  own diagonal axis-lock are its behaviour, not ours, and are worth a minute on
  a real handset before this ships.

## 2026-08-25 — Compose is a workspace, and cards belong to the publication

**For someone using the site**

- **The question "are you publishing with video?" is gone.** Compose no longer
  asks anything before you start. You get a headline, a dek, and two quiet rows:
  "+ Add video" and "+ Add research". A publication can have either, both, or
  neither.
- **The screen has a shape you can state in one sentence: left is what you build
  with, right is what you publish as.** The left rail holds your cards and the AI
  assistant. The middle holds the publication. The right holds the settings that
  get applied to it: the call, access, promote, and the checks that stand between
  a draft and publishing.
- **Cards are now one pool the whole publication draws on.** They were a step
  inside the video path, so building a deck meant going through the video
  recorder first, and a written report could not reach them at all. Now they sit
  at the top of the left rail with a count, each showing its name, a one-line
  summary, and its provenance tag.
- **You drag a card onto the video timeline or into the writing.** Drop it on the
  visual track and it becomes a timed overlay where you dropped it; drop it in
  the research and it becomes a figure at that point. The target lights up as you
  drag over it. The card stays in the tray afterwards, because the same card can
  be in both places, and each row tells you where it currently is.
- **Editing a card changes it everywhere at once.** A placement remembers which
  card it is, not a copy of it. Delete a card and it leaves both places rather
  than leaving a hole behind.
- **Dragging is not the only way.** Every card has a menu with "Place in video"
  and "Insert in research", which is what works on a phone and from a keyboard.
- **Adding a card starts from what you are trying to do**, not from a format
  list: make your case, prove it, compare, show the risk, your own. A Custom
  entry lists the same cards by shape for anyone who would rather pick a
  timeline than an intent.
- **Each module says what it holds.** "VIDEO 0:58", "RESEARCH 1,840 words", so
  you can see what the publication contains without scrolling through it.
- **Promote is a new section on the right**, and it is also reachable later from
  a publication that is already out, so promoting is not a decision you have to
  make at the moment of publishing.
- **The profile navigation is no longer on Compose.** It is not a tool for making
  a publication, and the left edge is now the toolbox.
- **On a narrow screen the toolbox is a drawer** opened from a button in the top
  bar that carries the card count, and the settings stack under the writing
  instead of being a third column there is no room for. On a laptop the toolbox
  collapses to icons.

**What it was before**

A fork, then a wizard. The first thing on the screen was "Are you publishing with
video?" with two answers, and the answer decided the shape of everything after
it. Video work got a rung containing the player, the trim, the timeline and,
inside that, the visual-overlay picker. Cards were reachable only from there.

They were not really reachable even then: the picker offered three fixed labels
("Price chart · entry & target", "Peer comparison", "Key stats") that looked like
cards and were strings. Nothing in Compose could create a card. The table, the
validation and the player's renderer all existed and had since the card engine
landed; the authoring end was never built, so `saveCards` had no caller.

**Two bugs found on the way, both losing data**

Tags were never read back from a draft. Compose started with an empty tag
selection whatever the draft actually held, so reopening a tagged publication
showed no tags, and the next save wrote that emptiness over the real ones. It is
now seeded from the draft.

The autosave saved stale tags. The save function read the current tag selection
but did not list it among the things that should rebuild the function, so the
thirty-second autosave kept writing whichever selection had been current earlier
in the session. Both are fixed.

**The part that usually breaks**

Reopening a draft could have shown the creator empty cards where their own gated
words used to be. The existing card reader deliberately strips the payload off
any locked card, which is exactly right for a reader without entitlement and
exactly wrong for the person who wrote it. Compose uses a separate author-side
read that keeps the payload, with an ownership check on top of the row-level
policy that already allows it.

The other one is the settings rail. On a narrow screen it stops being a column
and stacks under the writing, and it is moved by the layout rather than rendered
a second time. Two copies would have meant two sets of radio buttons sharing a
name and two labels pointing at the same field.

**For Krisi**

- **Promotion pricing is still undecided, and nothing here decides it.** The
  switch, the always-labelled rule and the after-publish entry point are built;
  the cost model is injected as a `PromoteModel` and the panel renders whatever
  it is handed, including nothing. Right now it says the price is not set and
  offers nothing selectable, so nothing can be sold at a price nobody has agreed.
  The four old fixed Boost packages are deliberately not wired in.
- **No migration.** Cards store what `publication_cards` already stores. A card's
  name, summary and provenance tag are derived from the payload rather than
  stored, so they cannot drift from the words on the card and no column was
  added.
- **Overlays still do not persist, and there is still no burn-in pipeline.** That
  was true before this batch and is unchanged: the workspace holds them in
  memory. The video module opens on an existing draft when that report has a
  clip, but its trim and overlays start empty. This is the same decision the
  build spec has open, and it is the main thing standing between the workspace
  and a publication whose overlays survive a reload.
- **The AI assistant's entries seed the Ask panel rather than calling dedicated
  pipelines.** Clicking one fills the prompt and leaves sending to the analyst,
  which is deliberate for anything that costs credits. "Generate cards from the
  thesis" in particular has no card-producing action behind it yet: the compose
  agent's action list can insert blocks into the document but cannot build a
  card. Devil's Advocate is priced at 4 credits with its own token budget.

---

## 2026-08-24 (later) — Explore's filters are searchable

**For someone using the site**

- **The ticker and sector filters are pickers you type into.** Clicking one
  opens a field; typing narrows the list; you choose from what is left. Names
  that start with what you typed come first. Before anything is typed the whole
  list is there, ordered most-covered first, so the control is still useful
  without searching.
- **The counts beside each option are gone.** No "(14)" and no "8
  publications", just the ticker or the sector. The ordering still carries
  coverage, which was the useful part.
- **On a phone it opens as a sheet**, with the field at the top and the results
  below it, sized to the space the on-screen keyboard leaves.

**What they were before**

A plain menu. A button opened a scrolling list, each row printing the option and
its publication count ("GS 2", "Software 5"), with no field and no way to type.
That is fine at a dozen tickers and unusable at the few hundred the list reaches
as the catalogue grows.

Worth recording, since it was asked: the earlier instruction to make these
searchable was never applied. The control had not changed since it was written
on 2026-08-18, and none of the commits that have touched this file since then
went near it.

**The part that usually breaks**

A list anchored under the trigger ends up behind the keyboard on a phone, so the
reader types and cannot see what they are choosing from. The sheet is sized from
`visualViewport`, which is the only thing that reports the space actually left.
Measured at a keyboard-sized viewport of 420px: the panel is 420, the list ends
at 419, the field is still visible, and 343px of a 616px list is showing and
scrolls.

**One thing to know about the option list**

The options come from what is on the wall, so today that is 14 tickers and 8
sectors rather than hundreds: Explore builds 30 tiles and the filter offers the
tickers those tiles cover. The picker scales to hundreds when the wall does.
Widening it to the whole catalogue would mean filtering could return
publications the wall never fetched, which is a different change and not this
one.

---

## 2026-08-24 — No slot without a video, and the report reads in two columns

**For someone using the site**

- **No publication without a video reserves space for one, anywhere.** The last
  holdout was the profile grid, where a written report sat inside a bordered
  16:9 box with its headline set into it. That box was an image slot with no
  image, kept so the grid rows lined up. Written reports are now their
  metadata, headline, dek and view count, and the grid is top-aligned so a
  shorter item simply ends sooner.
- **The report page reads in two columns.** The analyst's clip sits beside the
  writing rather than above it, so a reader can watch while reading instead of
  scrolling past the video to reach the words. The player is click-to-play, not
  autoplaying, and sticks within its column so it holds still for the length of
  the read.
- **On a phone the clip leads the page and then gets out of the way.** Once it
  is playing and has been scrolled past, it shrinks to a corner and keeps going,
  with a way back to its place in the page and a way to stop it.
- **A report with no video is a single column of writing**, unchanged.

**What needed no change**

- Markets publication rows already render through Today's row component, which
  stopped reserving a thumbnail in the previous batch.
- Explore and the Feed only ever query publications that have a clip.
- Today's lead and bands, the landing lead, and the profile lead tier were done
  in the previous batch.

**The placeholder now has exactly one use**

A clip that exists but whose poster frame Bunny has not produced yet. That is a
video with no still, not a publication with no video. Every other use is gone:
it is reached only through `ClipThumb`, from surfaces that have already
established a clip exists, plus two components that guard on the same condition.
If clips always arrived with a poster, the component would have no callers left.

**Two implementation notes worth keeping**

- Getting the phone order right (clip, writing, panels) needed `display:
  contents` on the layout wrappers below `lg`, which dissolves them so the clip
  and the trust panels can be ordered independently against the body. Without
  it the panels sat between the video and the first paragraph.
- The docked player is never re-parented. Moving an iframe in the DOM reloads
  it, which would restart the video at the exact moment it docked.

**Verified, and one thing not**

Checked signed out at 1440 and 390, on a report with a clip and one without.
The two-column layout, the sticky player, click-to-play, the phone stacking
order and the single-column no-video page all confirmed, including the sticky
geometry on a real report: a 763px block inside a 1087px column.

The phone docking is **not** confirmed. It depends on scrolling and on an
intersection observer, and the preview browser here never reports itself
visible, so the page does not scroll, observers do not fire and animation frames
do not run. The code is in and everything around it works; the behaviour itself
wants a real phone or a real browser window. To check it: open a report at
phone width, press play, and scroll into the text.

---

## 2026-08-23 (later still) — No video slot where there is no video

**For someone using the site**

- **Today no longer prefers publications with video when picking its lead.** It
  had been choosing the strongest publication *that has a clip*, falling back to
  the strongest overall, which meant a written report could be the best story of
  the day and still be demoted. Today is the reading surface; the lead is now
  simply the strongest item.
- **A publication with no video gets no image area.** Not a placeholder, not an
  empty frame, not a coloured block. It renders as a headline, dek and byline,
  the way a written report does everywhere else. Applied to Today's lead and
  rail posters, the Today row thumbnail, the landing lead, and the profile's
  lead tier, all four of which had been reserving a frame regardless and filling
  it with the analyst's colour.

**The one case the placeholder survives**

A clip that exists but whose poster frame Bunny has not produced yet. That is a
video with no still, which is not the same thing as a publication with no video,
and there the slot is legitimately a video slot.

**Selection versus rendering**

These are separate questions and only the first was asked about Today. A
profile's lead still prefers the analyst's video, because a profile is a
storefront rather than a reading surface. It obeys the same rendering rule when
the chosen publication has no clip.

**Verified**

Both branches, which the live data cannot currently produce on demand: every
demo analyst carries at least one clip. `/dev/today?lead=written` strips the
clip from the fixture lead, and `/dev/profile?pinned=r3` pins a written
publication as a profile lead. Checked at 1440 and 390. On the dev Today page
exactly eight media slots render for exactly the eight fixture items that have a
clip.

---

## 2026-08-23 (later) — Clips reach Today and the report page

**For someone using the site**

- **Today shows a real frame from the video** wherever a publication has a
  clip, on the lead and on every poster in the bands. It was showing a blank
  grey box with a play glyph. Nothing autoplays and nothing plays inline:
  pressing a poster opens the publication, which is the point of Today.
- **The report page now leads with the analyst's video.** The poster sits at the
  top with a clear play control, and pressing it plays the clip there on the
  page rather than sending the reader to the Feed. It does not autoplay; the
  reader chooses. Bunny's own controls are on, so it can be scrubbed and
  fullscreened.
- **The landing page's lead poster** had the same fault and is fixed with it.

**Why they were empty, and it was not the same reason twice**

- **Today knew about the clips all along.** It reads the same query the Feed and
  Explore read, and 78 of the 120 publications in its pool carry one. It drew
  the poster through Next's image optimiser, which fetches the file from our own
  server, where there is no referring page to send. The Bunny pull zone refuses
  that, so every thumbnail came back 403.

  Worth being precise, because the symptom misled: nothing fell back to the
  coloured placeholder. The placeholder is only reached when the thumbnail URL
  is null, and it was not null. It was a good URL our own optimiser could not
  fetch, so the surface showed neither a frame nor a placeholder. That is the
  same fault fixed for Explore and the Feed earlier today, in the two places
  that had not been converted.

- **The report page did not know.** There was no clip query and no video
  component on it at all. It was never wired, so no amount of ready clips would
  have shown anything.

- **Profiles were already fine.** They draw thumbnails with a plain image tag,
  so the pull zone serves them normally. The lead tier and the grid have been
  showing real frames since the clips went ready; nothing needed changing there.

**Checked and left alone**

- The coloured placeholder now appears only where a publication genuinely has no
  clip. Every poster on the site goes through one component, which falls back to
  the placeholder when there is no thumbnail, and the only other uses of it are
  the profile's written-report lead and a card that guards on the same condition.

**Known rough edge**

- Clips are portrait and several surfaces frame them landscape, so a 16:9 tile
  crops a portrait frame to its middle third. On Today's lead and the profile's
  lead tier that reads as a close crop rather than a full frame. Correct for a
  real talking head, where the middle third is the face, and left as it is
  rather than redesigning those tiles in a bug fix.

---

## 2026-08-23 — The Feed as designed, Discover retired, and Explore unblocked

**For someone using the site**

- **The Feed is the designed one.** Full-screen: one publication fills the
  viewport, scrolling snaps to the next, and the clip autoplays muted as it
  arrives and stops as it leaves. The clip and the publication's evidence cards
  share a single portrait stage, so moving sideways moves through the evidence:
  the analyst's face, then the case, then the unlock. Above the frame, the mono
  dateline; on the picture, ticker and direction chips, the seal when the call is
  resolved, and the analyst's identity band; beneath it, LIKE, DISCUSS, SAVE and
  SHARE with the pager at the right end. Keyboard throughout: up and down between
  publications, left and right through cards, a double right to the unlock card,
  M to mute, Space to pause.
- **Discover is gone.** Not renamed, retired. The Feed is the only video
  discovery surface and it is called Feed. The sections, the layout toggle, the
  text mosaic and the `?layout=` parameters have all gone with it. Old links
  still work: `/discover` permanently redirects to `/feed`.
- **Explore works again.** It had been showing "Nothing to explore yet" over a
  full catalogue. Tapping a tile now opens the Feed at that publication rather
  than a separate overlay player.
- **Thumbnails appear.** Every clip thumbnail on Explore, and the Feed's poster
  frame, had been rendering as a black rectangle.

**Why Explore was empty**

Two faults stacked, and both had to be true for the page to look broken.

- 111 of the 112 clips were still marked "processing", because the Bunny webhook
  that flips them to ready has never been registered. Explore only shows
  publications with a ready clip, so it had exactly one candidate.
- Explore's wall packs tiles into complete rows and discards an incomplete
  trailing row, so it ends flush. One tile cannot complete a row, so the one
  candidate was discarded too and the page rendered its empty state.

The Feed looked fine throughout because it was not showing video at all. It was
falling back to the old text mosaic, which read publications directly and never
needed a clip. That fallback was chosen by an env flag that was present but
empty, and an empty value counted as "explicitly off" rather than "unset". All
three are fixed: the clips are ready, a thin wall now renders a short row rather
than nothing, and the flag is deleted rather than corrected, because with the
mosaic gone it has nothing left to choose between.

**Also fixed**

- **Bunny thumbnails cannot go through Next's image optimiser.** The pull zone
  refuses requests with no `Referer`, and the optimiser fetches from our own
  server where there is no referring page: every request came back 403. They are
  now loaded as plain images, which the browser sends an origin with. The other
  fix is on the Bunny side, by allowing the no-referrer case, which is a
  deliberate security setting and not ours to flip.
- **The demo clips are portrait.** They were generated at 1280x720 before this
  design existed and sat letterboxed in the 9:16 stage. All 112 were regenerated
  at 1080x1920 and re-uploaded, and the previous Bunny assets were deleted first
  so the library holds one set.

**Where Discover appeared, and what happened to each**

- Routes: `(app)/discover/` and `dev/discover/` deleted; `/discover` redirects.
- Components: `components/discover/` (filter bar, report block, layout toggle)
  deleted, along with the Feed's tab bar, QuickPost composer, and the previous
  player and page wrappers that only Discover used.
- Links: the nav, the footer, the error and not-found pages, the error panel,
  Contact, Scoring, Subscriptions, the Dispatch and onboarding all pointed at
  `/discover`; all now point at `/feed`, or at `/explore` where they meant
  "browse analysts".
- Revalidation: seven `revalidatePath("/discover")` calls across the report,
  card, boost, social and publish paths now revalidate `/feed`.
- The `video_first_discover` feature flag, its helper and its env override:
  deleted.
- Boost placements `discover_researchers` and `discover_sidebar` renamed to
  `analyst_featured` and `analyst_sidebar`. Safe to rename because the `boosts`
  table has never been migrated, so no stored row carries the old values.
- Copy and comments across fourteen files, plus the sitemap entry.
- Docs: `CLAUDE.md`, `AGENTS.md`, `docs/PRODUCT_MODEL.md`, `docs/FRONTEND.md`,
  `README.md`, `docs/ROADMAP.md`, `docs/MOTION.md`, `docs/SCALE.md` and
  `docs/BACKEND.md`. CLAUDE.md and AGENTS.md are read at the start of every
  session and both said the Feed lives at `/discover`, so a stale line there
  would have kept steering work back to a surface that no longer exists.

**Needs Krisi**

- The Bunny webhook is still unregistered, so the 112 clips were promoted by
  polling again (`demo:video:check -- --promote`). Nothing has changed about
  items 16 and 17 in `docs/BACKEND_BRIEF.md`; they are still the fix.

**Left undone, deliberately**

- The QuickPost composer went with Discover. Analysts compose in Studio, which
  the nav's Write button already points at, so nothing is unreachable, but this
  did remove a one-line posting entry point rather than move it.
- The Researchers tab is gone and nothing replaced it. The two analyst boost
  packages are still priced and sold against a placement that now has no
  surface to render in.

---

## 2026-08-22 — Demo video, pass 2: a clip for every publication that should have one

**For someone using the site**

- Nothing is visibly different yet, and that is the intended stopping point.
  Explore and the Feed only show publications that carry a video clip, and the
  demo dataset had 455 publications and no video at all, so both surfaces were
  empty. There are now 112 clips generated and uploaded, one each for the three
  most recent publications of all 40 demo analysts. They sit in Bunny's
  "processing" state until the webhook is registered, so the surfaces stay empty
  until then; see below.
- The clips are honest placeholders, not pretend footage. Each one is the
  analyst's own placeholder thumbnail held for 30 to 85 seconds: their assigned
  colour, the same soft two-tone wash, the same abstract circle-and-shoulders
  figure at 20% opacity, with a slow drift of light across it so it reads as
  video rather than a frozen frame. No text, no initials, no stock footage of
  real people. At tile size it reads as a person on camera; at full size it is
  obviously synthetic, which is what a demo dataset should look like.
- An analyst is the same colour everywhere. The clips reuse `analystColor()`,
  the same id-seeded assignment the placeholder thumbnails already use, so an
  analyst's clip matches their placeholder on every surface.

**What was added**

- `npm run demo:video:generate` renders the clips into `demo-clips/`, which is
  gitignored, because 122 MB of mp4 has no business in the repo. Files are named for
  their report id so the upload step matches clip to publication by name rather
  than by guessing, and a manifest records the pairing.
- `npm run demo:video:upload` pushes them to Bunny and attaches a `video_clips`
  row to each publication. It resumes rather than duplicating if re-run, and
  deletes the Bunny asset again if the database row cannot be written, so a
  paid library never accumulates assets that teardown cannot see.
- `npm run demo:video:check` reports where every clip has got to on both sides,
  Bunny and the database, and is read-only unless given `--promote`.
- `npm run demo:teardown` already covers all of it: it reads the Bunny GUIDs out
  of the `video_clips` rows and deletes the assets before the rows. Confirmed
  against the real library: a dry run accounts for all 112.

**Needs Krisi**

- **Register the Bunny webhook.** Full URL, secret and the exact behaviour are
  in `docs/BACKEND_BRIEF.md` item 16. The handler was verified against the real
  library: wrong secret refused 401, right secret flips the clip to ready with
  Bunny's own CDN URLs and measured duration.
- **Registering it will not make these 112 clips ready.** Bunny fires on a
  status transition, and all 112 finished transcoding before any webhook existed
  to hear it. There is no pending delivery and Bunny does not replay. The
  registration covers future uploads; this batch needs one
  `npm run demo:video:check -- --promote` sweep, which is written and unrun.
- **This is not only a demo problem, and it is worse on the real path.** A
  creator whose upload finishes but whose webhook never lands cannot publish at
  all: the publish route refuses on `status !== 'ready'`, and captions are only
  ever requested by the webhook, so the "captions are still generating" gate
  never clears either. The clip sits in processing forever, nothing retries and
  nothing alerts. Item 17 asks Krisi to confirm the URL is genuinely saved and
  enabled in Bunny rather than just entered, and proposes a polling reconciler
  on the existing cron surface so a stuck clip heals itself.
- **The webhook never sets `published_at`.** It sets `status` and nothing else,
  while every discovery query filters on `status = 'ready' AND published_at IS
  NOT NULL`. The seeder sets it at insert so the demo does not need a second
  pass, but for real creator uploads the publish step is load-bearing and easy
  to miss. Item 16 has the detail.

**Found in passing, not fixed**

- Explore draws nothing at all below three ready clips. The wall packs into rows
  of six or three with `complete: true` and drops any incomplete trailing row,
  so one or two ready clips render as "Nothing to explore yet for this filter."
  Correct for a full wall, confusing while a dataset is filling up. Worth a
  short-row fallback if the empty state is ever reachable in production.
- `node_modules` on this machine was a full Next 15 install while `package.json`
  and the lockfile both specify Next 16, which broke `npm run lint` outright
  (`eslint-config-next/core-web-vitals` cannot resolve). `npm install` fixes it
  and left the lockfile untouched, so this was a stale local install rather than
  anything in the repo. Worth knowing because a dev server started before that
  install keeps running against the deleted modules and 500s on every route.

---

## 2026-08-21 — Live-audit fixes: the signed-out crash on Today and Markets, the Markets placeholders, report headlines, and honest demo data

**For someone using the site**

- `/home` (Today) no longer breaks for signed-out visitors. It was showing an
  error page instead of the front page, and "Try again" could not recover it.
  `/markets/NVDA` and every other ticker page failed roughly half the time with
  the same fault; that is fixed too.
- The error page keeps the site chrome. It used to replace the whole page with
  bare centred text — no logo, no nav, no footer — so a visitor who landed there
  had no way into the product. It now sits inside the normal layout. Its wording
  also agrees with itself: the copy, the button and the nav all call `/discover`
  the Feed, where the copy previously said "the feed", the button said "Go to
  Discover" and the nav said "Feed".
- Markets no longer prints an engineering note to visitors, and no longer shows
  three consecutive blocks of grey dashes. The Movement band is gone (its two
  columns needed data the quote path does not carry), the twelve sector cards
  now show their real coverage counts instead of "--", and the ETF rows show a
  real day change instead of "--" and "0 PUBLICATIONS".
- Report pages always open with a headline. Roughly a fifth of publications had
  no title at all, so the page began with a chip row, a timestamp and then the
  dek — and the body was that same dek repeated, giving the reader one sentence
  twice. On the page where someone decides whether to pay.
- Nothing on the site now explains its own implementation to the reader. Four
  pieces of copy did; the sector Performance band that existed only to carry one
  is gone, and the sector header no longer reserves an empty price slot.
- The demo data no longer reads as fake. Reseeded to 455 publications across 40
  analysts: no publication is untitled, no two share a headline or body text, no
  analyst is graded HIT and MISS on the same name, nobody is called "Demo
  Investor", no two commenters post identical text across 1,132 comments, and
  "[Demo post]" is gone. Every publication labelled CALL now actually carries a
  locked call (224 of 224), which was not true before.

**Needs Krisi**

- **The root cause is a trap that will recur.** `cachedPage()` wraps a builder
  in Next's `unstable_cache`. Anything inside that scope that reads `cookies()`
  throws — and the cookie-bound Supabase client reads cookies to construct
  itself. Two builders did that. Both cache entries are shared across all
  visitors, so they had no business reading one reader's session anyway. Rule
  for new code: inside `cachedPage`, use `createPublicClient()` from
  `src/lib/supabase/public.ts`, never `createClient()` from
  `src/lib/supabase/server.ts`. Worth an ESLint rule or a CI check; there is a
  call-graph taint pass in the batch notes that found all of them.
- **Movement on Markets is removed, not solved.** Bringing it back needs
  per-symbol day change and average volume on the *list* quote path. Today only
  the single-symbol snapshot carries them. Same for a sector-level day change,
  which needs a constituent-weighted index we do not build.
- **The demo reseed ran against the production project** (`--allow-prod`), since
  there is no dev or staging Supabase configured. Old demo content was archived,
  not deleted, so the rows are still there and hidden by RLS. A real dev project
  would make this safe to iterate on.
- **One publication on Bar's own account** (`@barams2023`, published 18 Aug) has
  an empty title and an empty body, so Today lists it as "Untitled research". It
  is real account data, not demo data, so it was left alone -- it needs a
  decision, not a fix.
- The Performance band on `/markets/sector/[sector]` is removed, not solved. A
  sector-level index needs a history of constituent prices, which the quote path
  does not carry. The sector day change shown in the header is real: the
  equal-weight average of the listed names.
- Two caveats were kept but rewritten out of engineering voice, and both still
  describe real gaps: Inbox notification preferences do not persist, and Compose
  overlays are previewed but not burned into the published video.
- Still open from before: `formula_version` columns on `profiles` and
  `moat_score_snapshots`, and the unresolved Track Score formula (docs describe
  a modified Elo, the shipped engine computes a Wilson composite).

---

## 2026-08-21 — Demo content is archived rather than deleted, and the content badge is earned

**For someone using the site** Publication lists separate live work from
archived work. A publication's content badge (`VIDEO · CALL · CARDS`) is now
built only from what is actually stored, rather than asserted.

**Needs Krisi** `purge_demo_author` cannot delete a locked report, so the reseed
archives instead. Archiving hides rows from readers via RLS — it does not remove
them. A real purge needs that migration.

---

## 2026-08-20 — Demo dataset: 40 analysts with publications, calls, cards and comments

**For someone using the site** The site has a populated body of research:
analysts with track records, resolved and open calls, evidence-card stacks,
comment threads, followers and paying subscribers. Markets charts also got
readable axes, so a price can actually be read off the plot.

**Needs Krisi** Every demo account is `@stoa.demo`, which is the scope
`npm run demo:teardown` keys off. No video yet, so the Feed relies on the later
video pass.

---

## 2026-08-20 — Backend brief items 1–6, plus scale and performance hardening

**For someone using the site** Pages render markedly faster, especially the
second visitor to Markets or Today. Evidence cards, instrument follows,
threaded discussions with likes, and publication tagging all went live.

**Needs Krisi** This is the batch that implements `docs/BACKEND_BRIEF.md`; see
`docs/BACKEND_BRIEF_STATUS.md` for what is done versus outstanding. Per-card
paywalling is enforced in RLS (migration 0051), not in the query, so any new
read path inherits it. Engagement events are insert-only and partitioned.

---

## 2026-08-18 — Feed completion, and the Compose fork with the video editor

**For someone using the site** `/discover` is the video Feed and is on by
default: a vertical stream with evidence cards, provenance inks, sealed cards,
the Steelman, stage markers and real discussions. Compose starts with a single
choice, video or written, and shows what each path reaches; the video rung has
thumbnail creation and a two-track overlay editor.

**Needs Krisi** Video storage is intended as built; the open gap is burn-in.

---

## 2026-08-18 — The landing page, and marketing copy rewritten around the record

**For someone using the site** A new public landing page: the doors, a glimpse
of Today, and verdicts beside the wall of faces. All marketing copy now argues
from the permanent record rather than from a rating.

**Needs Krisi** Nothing outstanding.

---

## 2026-08-18 — Today rebuilt as the daily newspaper, Explore added, Markets given a live tape

**For someone using the site** `/home` is Stoa's daily briefing — a lead,
what is trending, and the calls the market just graded. `/explore` is a wall of
faces that hands off to the Feed player. Markets gained a running tape, theme
momentum and theme pages, live day change and Yahoo news.

**Needs Krisi** Until engagement events accumulate, the lifecycle stages that
drive placement fall back to attention-per-day since arrival rather than a
windowed velocity. Thresholds are named constants in
`src/lib/lifecycle/stages.ts`.

---

## 2026-08-18 — The profile restructured into three tiers of the analyst's work

**For someone using the site** The analyst profile replaced its tab strip with
three tiers of work. The private area merged the investor sections (library,
subscriptions, following) and the creator sections (publications, track record,
audience, earnings, storefront) into one place, and the role switcher is gone.

**Needs Krisi** Nothing outstanding.

---

## 2026-08-18 — Public performance scoring and aggregated stance removed

**For someone using the site** No score, rating, rank, percentile or
leaderboard appears anywhere public, and no surface aggregates analysts into a
verdict — no long/short splits, average targets or consensus. Analysts appear as
an avatar and a name. Graded outcomes are still public, permanent and attached
to every call. Placement is driven by the lifecycle model, not by score.

**Needs Krisi** The engine still computes a private Track Score that only the
analyst sees. It must be settled before it is ever shown publicly again, and the
formula is unresolved — see `docs/PRODUCT_MODEL.md`, "the scoring formula is
unresolved".

---

## 2026-08-16 — Markets rebuilt as an editorial surface

**For someone using the site** Markets became a browsable editorial surface
rather than a screener: Explore bands, a stock page, sector pages, ETF pages,
an instrument sheet and full chart timeframes.

**Needs Krisi** Nothing outstanding.

---

## 2026-08-16 — Global nav rebuilt, and a platform-wide design-token audit

**For someone using the site** Consistent nav proportions, spacing and type
across every page. Ad-hoc per-page colours and arbitrary spacing values were
replaced by the token scale, and the paper background was warmed so it reads as
aged ledger rather than grey-green.

**Needs Krisi** `docs/FRONTEND.md` is the source of truth for tokens. Two
neutrals (`--surface`, `--surface-2`) are not derived from `--paper` and must be
moved by hand whenever it changes.
