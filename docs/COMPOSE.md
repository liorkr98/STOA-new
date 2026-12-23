# Compose: three publication types, one spine

The authoring model. This is the source of truth for `/studio/compose`.
`docs/PRODUCT_MODEL.md` describes the public surfaces; this file describes
how an analyst actually publishes.

## The three types

Compose opens by asking what the analyst is publishing. Three types, each
named with how long it can be. Every type can be free or premium, and none
is limited to an audience by its type: reach comes from Boost and from the
Feed (Bar, 2026-12-21).

| Type | Size | Stored as |
| --- | --- | --- |
| **Video** | Up to 90 seconds | `content_type = video` |
| **Brief** | Up to 300 characters | `short_post` |
| **Thesis** | A full report | `research` |

The type is chosen on the picker and stored with the draft. It does not
change afterwards: a brief that grows into a thesis is a new thesis. The
public type label everywhere on the site is the type's name (VIDEO, BRIEF,
THESIS).

Each maps onto a value of the database's `content_type` enum. The enum's
fourth value, `call`, was the Verdict type, retired with grading on
2026-09-24: migration 0067 relabels those rows as theses or briefs and
refuses the value, and until then they read as theses.

**The picker.** Three blocks on a desktop (name, size, a sketch of the post
on Today, a coral Start); on a phone three compact rows, all above the
fold, each one tap to start. Under the cards, every draft: type,
headline, when it was last touched, and how far along its spine it is
(`src/lib/compose/drafts.ts` derives this from what is stored, never from a
recorded step). A draft opens at the first step it has not finished. The
route is `/studio/compose` with nothing after it; `?type=video` starts a
type, `?id=` reopens a draft.

## Call

A Call (Bar, 2026-12-23) is a stock, a direction and a timeframe: 1 week,
1 month, 3 months, 6 months or 1 year (`src/lib/compose/call.ts`). Its one
step is the stance screen as "Make your call", with the timeframe pills and
an optional reason of up to 300 characters under the direction. It needs no
headline: one is made from the call ("NVDA long, 3 months") unless the
creator writes one. It can add cards and a boost; it has no thesis.

It stores as a short post (`type = 'short_post'`, the reason in `summary`)
with `reports.call_timeframe` set, so everything that reads short posts
still works, and Today labels it "Call · 3 months". The column comes from
migration 0075 (draft, applied by Krisi), which also freezes the timeframe
once published and requires a stock and a direction on a published call.
Until it is applied Compose does not offer Call (`reportsHaveCalls` in
`src/lib/db/publication-row.ts` checks for the column), and `?type=call`
opens the picker. Nothing grades, scores or resolves a call: that is for
later.

## The spine: Write, then Publish

Every type has one mandatory step, then reaches the publish screen:

| Type | The step |
| --- | --- |
| Video | the video, with its headline under the clip |
| Brief | the headline, then the take (short text) |
| Thesis | the headline, then the report (the full writer) |
| Call | the stock, long/short/hold, a timeframe and an optional reason |

The headline and the tags are mandatory on every type. The headline
lives on the content screen: above the words on the written types, under
the clip on a video. Continue asks for it once the content
is in. On a brief and a thesis the headline field has focus on arrival and
Enter moves into the text. The tags sit at the top of the publish screen
("Where it shows up"), with their list open on arrival when nothing is
chosen, so the primary tag is one tap; Publish refuses without one.

No screen carries explanatory copy: a heading, the work, one button. The
only sentences are refusals naming what is missing, and the one rule a
creator would otherwise get wrong on a live piece (what can no longer
change).

**One button per screen, and its label is what pressing it does.** On the
spine it reads **Continue**, and when the step is not done it refuses and
says what is missing beside the button, in the creator's terms ("Add a
video first. Record one, or upload one", "Write the take first", "Choose
long, short or hold for PLAB", "Choose a primary tag"), staying put until it is fixed. In a feature editor it reads
**Skip** when nothing has been added, **Done** when the feature is complete,
and Done that refuses and names what is missing when it is half done.
Partial information never passes. The rule is `advanceFor` in
`src/lib/compose/steps.ts`; the publish button reads every spine step and
every feature through the same function, so a half-entered stance cannot
go out.

The first pass guides: a step not yet reached is dimmed and not clickable in
the tracker. Reaching the publish screen unlocks every step as a tab.

## The features menu: on the publish screen, never as steps

What a publication may add on top of its spine is a menu on the publish
screen (`featuresFor` in `steps.ts`):

| Type | Can add |
| --- | --- |
| Video | a stance, cards, a boost, a full thesis |
| Brief | a stance, cards, a boost |
| Thesis | a stance, cards, a boost |

Each tile says what the feature is and whether it has been added (`NVDA ·
Long`, `4 cards`, `On`, `1,840 words`). Opening one goes into that
feature's editor and Done brings you back to the menu. A feature opened and
left half done says so on its row in the same words the publish button
refuses with. Nothing here is a step in a sequence.

**The stance** is a ticker and a direction: any name Stoa can look up,
including the macro instruments (gold is XAUUSD, WTI crude USOIL, Brent
UKOIL, the ten-year US10Y, bitcoin BTCUSD), and long, short or hold. The
ticker is looked up as it is typed and a name that does not resolve is
refused. One stance per publication, on any type. There is no target, no
horizon and no entry price: nothing is graded (`StancePanel` in
`src/components/editor/publish-panel.tsx`). Publish is one press; there is
no lock confirmation.

**The stance between sessions.** Migration 0065 adds `reports.stance` (long,
short or hold) beside `reports.ticker`. Compose writes it in its own
statement after the draft row, so a draft saves even where the column is
missing, and the stance screen then says the direction stays in the tab.
Publish writes the stance before the row is published; from then it is
frozen with the ticker. (The database marks publication with a column still
called `locked_at`. That name is a leftover: it records when a piece was
published and has nothing to do with grading.)

## Tags: type to narrow

Choosing a tag opens a list you type into, the same pattern as Explore's
filters (`TagSearch` in `src/components/compose/tag-picker.tsx`). Before
anything is typed the most-used tags across published work come first
(`listTagUsage` in `src/lib/db/reports.ts`), then the whole list by group.
Typing narrows to one flat list, names that begin with the query before
names that merely contain it; arrows move, Enter picks, Escape closes. The
list is closed: when nothing matches it says so and points at the sectors
and themes. One primary tag drives placement; up to two secondary tags are
searchable only. The primary auto-fills from the stance's sector, one click to
change.

## The rail: only where the screen can take what it holds

The left toolbox rail was built for the old workspace, where everything was
on screen at once and cards needed a permanent home to drag from. Beside a
three-step spine with features behind a menu, a rail that is always there
contradicts the structure. The rule now (`railFor` in
`src/lib/compose/rail.ts`): the rail exists only where the screen can take
what it holds, its contents match that screen, and it is absent everywhere
else. It never folds to a column of icons.

| Screen | Rail |
| --- | --- |
| The report (the writer) | The card tray and the assistant |
| Cards | The card tray (its order is set there) |
| Video, once a clip is loaded | The card tray, for the timeline |
| Video before a clip, a live piece's read-only clip, the take, the stance, the headline, tags, publish | None; the canvas takes the full width |

On a phone the same contents open as a drawer from a Toolbox button in the
top bar, on the same screens.

## Assistant

Everything AI lives in the **Assistant** section of the rail, on the writer,
because every reply it makes (a metric, a chart, a card, a tightened
passage, a headline) lands in the writer:

- Ask AI
- Fact-check (any type with a writer)
- Visualize selection
- Templates
- Generate cards, charts, structure, tighten, headlines, Devil's Advocate

The one AI action that serves the cards screen, drafting cards from what has
been written, is a button on that screen's canvas. Nothing AI belongs in the
top bar.

## Cards

Cards are evidence. On a thesis they are the short preview of the full text.
On a video they sit on the editor and can be dropped onto the visual track.
They are a shared asset pool: the same card can be in both, a placement
stores only the card's id, and a card's id is minted on the client and kept
for life across saves.

A **Chart** card is a live tape from **TradingView** (Advanced Chart widget).
A compare line still uses TradingView Lightweight Charts, because the widget
cannot overlay a second symbol. Dummy SVG is not a source.

Editing a card ends with **Done**: it closes the editor and, on a draft, runs
the same save the header makes. Done means finished for now, never locked.

The **Steelman** card is parked (see `docs/PRODUCT_MODEL.md`): not offered in
the library until the analysis that supplies the objection works. Existing
Steelman cards still render.

## Recording a clip

The video screen offers two ways in: **Record with your camera** and the
upload drop zone. Record opens a portrait stage (9:16, the Feed's frame) that
first says why the camera is needed and only asks for it on **Turn on
camera**; refusal, a busy camera and a device with no camera each get their
own plain message with **Try again** and **Upload a file instead**. Live,
there is a mirrored preview, a shutter, and once recording starts a REC clock
with the time left (the cap is the same 90 seconds as an upload). **Pause**
beside stop holds the take with the camera still live; **Resume** carries on
in the same take. Stop lands on a review of the take with **Record again** or
**Use this clip**. A laptop webcam's landscape picture is recorded through a
canvas that keeps its middle 9:16.

The take becomes an ordinary File and goes down the upload path from there:
the same trim, cover, overlays and the same upload at publish. There is no
second path. A chosen clip is held in the tab until publish, because a clip
row can only hang off a published report; a reopened video draft therefore
starts at the video step again, and the picker says so.

Support is `getUserMedia` plus `MediaRecorder` on a secure origin. Where the
browser cannot record, Record is not offered and a line under the drop zone
says so.

The video screen is one screen, not two: the two ways in while no clip is
loaded, and the editor on the same screen the moment one is (`<VideoRung
stage="all">`), and under the editor the headline and the dek. With a clip
loaded, Record, Replace and Remove video sit above the picture as three
buttons that wrap on a phone (the browser's own file control used to sit
there at its native width and made the screen scroll sideways). The four-types restructure lost the two ways in
for a day (the chooser was wired to a stage the combined screen never sent);
they are back, and the fixture `/dev/compose?shape=video` opens on them.

## The video editor

One picture above one timeline, trim by dragging the ends of the
filmstrip (ink brackets), text and insets dragged on the picture, timed by dragging the
ends of their bar. At rest, under the timeline, there is one control: **Add
overlay**. It opens a short menu (text, a card, a chart, a diagram, an
image); choosing one adds it at the playhead and selects it, and only then
do its settings appear. Card is always on that menu: with cards in the deck
it lists them, with none it opens the card library and places the new card
at the playhead the analyst was on (the old Card button was disabled with no
cards, and on a new video draft there never are any yet, so cards read as
missing). Overlays are stored
with the publication (`reports.video_edit`) and drawn by Stoa's player over
the clip, from the same renderer as "Preview as it will publish". They are
not composited into the video file: a clip shared or downloaded elsewhere
plays without them. "Add overlay" is a coral pill, and the selected
overlay's settings and the Cover sit in grey wells.

On a live publication the video screen opens to be read (`frozen` on
`VideoRung`): the picture plays as it publishes, and there is no Record,
Replace or Remove, no trim, no toolbar and no inspector; the heading reads
"Your video" and one line says the clip can't change. Saving an edit
to a live piece never sends the video edit, so offering those controls would
have been a lie.

## Saving

There is no Save draft button. The draft saves itself: every thirty seconds
while there are unsaved changes, on every screen change, when the tab goes
to the background, when a card's editor closes with Done, and before leaving
through the dialog below. The true state sits in the header on a desktop
("Saved just now") and beside the forward button on a phone, and it
never goes quiet: "Unsaved changes", "Saving…", "Saved just now" (then
"Saved 3 min ago"), or "Not saved: <reason>" in rust when the server refused.
Any change counts, not only words.

**After Publish** the workspace gives way to the "It's live" screen
(`<ItsLive>`, `src/components/compose/its-live.tsx`): the piece as it now
sits on Today ("On Today now"), a coral Share (the share sheet, or the link
copied), Open it, and Write another. A video still processing says so in one
line. Publish therefore no longer redirects to the report page; it only does
when there is no author to draw the preview with.

Leaving with unsaved work is never silent. A reload, a closed tab or a typed
address gets the browser's own prompt. One of the app's own links opens a
dialog with three choices: save and leave, leave without saving, or stay.
Publishing navigates on purpose and is never interrupted.

Editing a live publication is the one place a button stays: **Save changes**
in the header, because an edit files a public EDITED marker and must be
meant. Every screen opens with one grey-well line: a coral Live chip, "Edits
show an edited mark", and what is locked (the stance, the type, the access).
The publish screen becomes "Edit what's live": tags, the features menu and
the preview, with Save changes as its one coral button; who can read it and
the disclosures are not shown, because neither can change. The stance is frozen with the ticker and cannot change; its row on
the features menu opens to be read, and a live piece with no stance cannot
gain one. A live clip cannot change either, unless the piece has none that
plays.

## Access

On every type, three modes on the publish screen:

1. **Free.** Anyone.
2. **Subscribers.** Members only (optional plan rank and perks).
3. **Paid unlock.** One-time purchase. The analyst can also tick **Members can
   open this without paying**.

## What does not change

The public surfaces stay video-first. There is still no Discover. Nothing
is graded, scored or resolved. A brief does not run the
fact-checker. The card tray and library, drag into the timeline and into
the writer, card identity across saves, the assistant, three-ink
provenance, per-card locking, the recorder, the upload path, edit markers on
published work and delete-versus-archive are all as they were.
