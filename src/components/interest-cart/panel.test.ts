/**
 * The cart panel's week as rendered: remove controls on the current week
 * only, named for the ticker, the summary line, the empty state, and the nav
 * badge after a removal. Part of `npm run test:cart`.
 */
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

mock.module("@/app/actions/interest-cart", { namedExports: { cartTickerInfo: async () => ({}), interestCartAccess: async () => ({ open: true, recheck: false }) } });

const { WeekContents, weekSummary, videoClock, videoMomentUrl, publicationMomentUrl, SourceLine, placeLabel } = await import("@/components/interest-cart/cart-panel");
const { cartMarkLabel } = await import("@/components/interest-cart/cart-trigger-impl");
const { without } = await import("@/components/interest-cart/cart-runtime");
const { summariseWeek } = await import("@/lib/interest-cart/cart");

const tap = (ticker: string, direction: "bull" | "bear") => ({ id: Math.random().toString(36), userId: "u", ticker, direction, source: "site" as const, videoId: null, videoChannel: null, videoSeconds: null, createdAt: "2026-10-13T10:00:00.000Z" });
const week = summariseWeek("2026-10-12", [...Array(7)].map(() => tap("NVDA", "bull")).concat([tap("NVDA", "bear"), tap("TSLA", "bear")]));
type WeekProps = Parameters<typeof WeekContents>[0];
const render = (props: Pick<WeekProps, "week" | "current" | "onRemove"> & Partial<Pick<WeekProps, "sources">>) =>
  renderToStaticMarkup(h(WeekContents, { lastWeek: null, info: () => undefined, leaveTo: () => () => undefined, ...props }));

test("the current week's rows each carry a remove control named for the ticker", () => {
  const html = render({ week, current: true, onRemove: () => undefined });
  assert.match(html, /aria-label="Remove NVDA from this week"/);
  assert.match(html, /aria-label="Remove TSLA from this week"/);
  assert.equal(html.match(/from this week"/g)?.length, 2);
});

test("a past week renders no remove control", () => {
  const html = render({ week, current: false, onRemove: () => undefined });
  assert.doesNotMatch(html, /Remove/);
});

test("the summary line follows the week", () => {
  assert.equal(weekSummary(week, true), "2 tickers · 9 taps · resets Monday");
  const after = summariseWeek("2026-10-12", [tap("TSLA", "bear")]);
  assert.equal(weekSummary(after, true), "1 ticker · 1 tap · resets Monday");
  assert.match(render({ week: after, current: true, onRemove: () => undefined }), /1 ticker · 1 tap/);
});

test("removing the last ticker shows the existing empty state", () => {
  const html = render({ week: summariseWeek("2026-10-12", []), current: true, onRemove: () => undefined });
  assert.match(html, /Nothing in your cart this week/);
  assert.doesNotMatch(html, /Remove/);
});

test("the nav badge drops at once on removal and comes back on Undo", () => {
  assert.equal(cartMarkLabel(week.taps), "Your cart, 9 taps this week");
  const removed = without(week, "NVDA");
  assert.deepEqual(removed, summariseWeek("2026-10-12", [tap("TSLA", "bear")]), "the on-screen week matches what the store will return");
  assert.equal(cartMarkLabel(removed.taps), "Your cart, 1 tap this week");
  assert.equal(cartMarkLabel(without(removed, "TSLA").taps), "Your cart");
  assert.equal(without(week, "AAPL"), week, "removing a ticker not in the week changes nothing");
});

test("each row offers Where you saw it, closed until asked", () => {
  const html = render({ week, current: true, onRemove: () => undefined, sources: async () => [] });
  assert.equal(html.match(/Where you saw it/g)?.length, 2);
  assert.match(html, /aria-expanded="false"/);
  assert.doesNotMatch(render({ week, current: true, onRemove: () => undefined }), /Where you saw it/);
});

test("a source opens the video at the second of the tap", () => {
  assert.equal(videoMomentUrl("uhiQzbgiICY", 395.7), "https://www.youtube.com/watch?v=uhiQzbgiICY&t=395s");
  assert.equal(videoMomentUrl("uhiQzbgiICY", 0), "https://www.youtube.com/watch?v=uhiQzbgiICY");
  assert.equal(videoClock(395), "6:35");
  assert.equal(videoClock(3723), "1:02:03");
});

const sourceTap = (extra: object) => ({ id: "t", userId: "u", ticker: "NVDA", direction: "bull" as const, source: "site" as const, videoId: null, videoChannel: null, videoSeconds: null, createdAt: "2026-10-27T09:00:00.000Z", ...extra });
const line = (extra: object) => renderToStaticMarkup(h("ul", null, h(SourceLine, { tap: sourceTap(extra), leaveTo: () => () => undefined })));

test("Where you saw it: a tap made on a Stoa video opens that video at the moment of the tap", () => {
  const html = line({ sourcePath: "/feed", publicationId: "b5e8342b-d337-4711-a5ef-472b990c4940", publicationTitle: "Nvidia: the backlog is real", publicationAnalyst: "Marcus Webb", publicationSeconds: 135 });
  assert.match(html, /href="\/feed\?at=b5e8342b-d337-4711-a5ef-472b990c4940&amp;t=135"/);
  assert.match(html, />2:15</, "the moment is shown");
  assert.match(html, /Opens the video/);
  assert.equal(publicationMomentUrl("b5e8342b-d337-4711-a5ef-472b990c4940", null), "/feed?at=b5e8342b-d337-4711-a5ef-472b990c4940");
  assert.equal(publicationMomentUrl("b5e8342b-d337-4711-a5ef-472b990c4940", 0), "/feed?at=b5e8342b-d337-4711-a5ef-472b990c4940");
});

test("Where you saw it: a tap made on a publication names it and opens its video", () => {
  const html = line({ sourcePath: "/feed", publicationId: "b5e8342b-d337-4711-a5ef-472b990c4940", publicationTitle: "Nvidia: the backlog is real", publicationAnalyst: "Marcus Webb" });
  assert.match(html, /href="\/feed\?at=b5e8342b-d337-4711-a5ef-472b990c4940"/);
  assert.match(html, /Nvidia: the backlog is real/);
  assert.match(html, /On Stoa · Marcus Webb/);
  assert.doesNotMatch(html, />\/feed</, "not the raw page address");
});

test("Where you saw it: a tap beside a ticker alone names the place", () => {
  const html = line({ sourcePath: "/markets/NVDA" });
  assert.match(html, /href="\/markets\/NVDA"/);
  assert.match(html, /Markets · NVDA/);
  assert.equal(placeLabel("/markets/nvda?range=1Y"), "Markets · NVDA");
  assert.equal(placeLabel("/markets/sector/semiconductors"), "Markets · semiconductors");
  assert.equal(placeLabel("/home"), "Today");
  assert.equal(placeLabel("/feed"), "Feed");
  assert.equal(placeLabel("/analyst/james_okonkwo"), "@james_okonkwo");
  assert.equal(placeLabel("/"), "The landing page");
  assert.equal(placeLabel("/somewhere-new"), "Stoa");
});
