import type { FeedCard, FeedComment, FeedPublication } from "@/lib/feed/types";
import type { Direction } from "@/lib/types";
import { sealStoredEdit, type StoredVideoEdit } from "@/lib/compose/overlays";
import type { AttentionSample } from "@/lib/lifecycle/stages";
import { demoClipPath } from "@/lib/demo/clips";

/**
 * Dev-only fixtures for the Feed player and the Explore wall. Fictional
 * analysts with no photos, hatched posters instead of thumbnails, fake
 * durations, invented card content. Only ever imported from /dev routes.
 */

const NOW = Date.parse("2026-08-18T14:00:00Z");
const hoursAgo = (h: number) => new Date(NOW - h * 3_600_000).toISOString();

type A = FeedPublication["analyst"];
const a = (handle: string, displayName: string, followers: number): A => ({ id: `fx-${handle}`, handle, displayName, avatarUrl: null, followers });
const KENJI = a("kenji_mori", "Kenji Mori", 4700);
const HELEN = a("helen_cho", "Helen Cho", 9400);
const MARCUS = a("marcus_webb", "Marcus Webb", 8200);
const PRIYA = a("priya_raman", "Priya Raman", 5400);
const JONAH = a("jonah_ellis", "Jonah Ellis", 2400);
const MIRA = a("mira_solberg", "Mira Solberg", 860);
const NOA = a("noa_shalev", "Noa Shalev", 48);
const DANIEL = a("daniel_okafor", "Daniel Okafor", 2800);
const LEAH = a("leah_berg", "Leah Berg", 1100);
const NATHAN = a("nathan_adebayo", "Nathan Adebayo", 1650);
const CLARA = a("clara_voss", "Clara Voss", 1900);
const AMIRA = a("amira_hassan", "Amira Hassan", 6100);

function fullStack(id: string, ticker: string, locked: boolean[], access: FeedPublication["access"]): FeedCard[] {
  const l = (i: number) => Boolean(locked[i]);
  return [
    { kind: "thesis", id: `${id}-c0`, locked: l(0), title: `The case for ${ticker}`, body: "Consensus is modelling a normal cycle. The supply data says this one is not normal, and the customers with the least price sensitivity are the ones buying." },
    { kind: "edge", id: `${id}-c1`, locked: l(1), street: [{ text: "Units grow 12% next year", ink: "auto" }, { text: "Gross margin flat at 58%", ink: "auto" }], mine: [{ text: "Units grow 22%", ink: "creator_est" }, { text: "Gross margin 61% on mix", ink: "creator_est" }] },
    { kind: "thesis", id: `${id}-c2`, locked: l(2), title: `What I am watching on ${ticker}`, body: "Two facts would make me rewrite this. Lead times falling through 20 weeks, or the largest customer cutting the capex guide. Until one of those prints, the mix is the story." },
    { kind: "kill_switch", id: `${id}-c3`, locked: l(3), conditions: [{ text: "Lead times fall below 20 weeks", ink: "auto" }, { text: "The largest customer guides capex down", ink: "plain" }] },
    { kind: "catalyst_timeline", id: `${id}-c4`, locked: l(4), events: [{ dateISO: hoursAgo(24 * 20), label: "Q2 print", past: true }, { dateISO: hoursAgo(-24 * 30), label: "Analyst day", past: false }, { dateISO: hoursAgo(-24 * 75), label: "Q3 print", past: false }] },
    { kind: "checklist", id: `${id}-c5`, locked: l(5), rows: [{ label: "Backlog growing", status: "done", ink: "auto" }, { label: "Pricing holding", status: "done", ink: "creator_est" }, { label: "Inventory days falling", status: "pending", ink: "auto" }, { label: "Insider buying", status: "failed", ink: "auto" }] },
    { kind: "figure", id: `${id}-c6`, locked: l(6), caption: "Lead times vs price, trailing 8 quarters", imageUrl: null, source: "creator" },
    { kind: "steelman", id: `${id}-c7`, locked: l(7), objection: "Capacity additions announced this year land in exactly the window this view needs supply to stay tight.", answer: "They land, but they land at trailing-edge nodes. The tightness is at the leading edge, and the announced capacity is a rounding error there until 2028." },
    access === "free"
      ? { kind: "read", id: `${id}-read`, locked: false, href: `/report/${id}` }
      : { kind: "unlock", id: `${id}-unlock`, locked: false, access, price: access === "paid" ? "$7" : null, href: `/report/${id}` },
  ];
}

function noteStack(id: string): FeedCard[] {
  return [
    { kind: "thesis", id: `${id}-c0`, locked: false, title: "What this note covers", body: "A short read on a headline that will move the tape today. No stance, just context." },
    { kind: "read", id: `${id}-read`, locked: false, href: `/report/${id}` },
  ];
}

const comments = (id: string, author: A): FeedComment[] => [
  { id: `${id}-m1`, parentId: null, author: { handle: "noa_bergman", displayName: "Noa Bergman", avatarUrl: null, isAuthor: false }, createdAt: hoursAgo(3), text: "If the largest customer pushes a campus out by a year, does the queue clear or does it just move?", likes: 12 },
  { id: `${id}-m2`, parentId: `${id}-m1`, author: { ...author, isAuthor: true }, createdAt: hoursAgo(2), text: "It moves. A delay changes whose name is on the quarter, not whether the slot exists.", likes: 31 },
  { id: `${id}-m3`, parentId: `${id}-m1`, author: { handle: "dana_katz", displayName: "Dana Katz", avatarUrl: null, isAuthor: false }, createdAt: hoursAgo(1), text: "That is the distinction I was missing.", likes: 4, replyingTo: author.displayName },
  { id: `${id}-m4`, parentId: null, author: { handle: "sam_whitfield", displayName: "Sam Whitfield", avatarUrl: null, isAuthor: false }, createdAt: hoursAgo(6), text: "The mix point is the part the notes I read keep skipping.", likes: 7, mine: true, likedByMe: true },
];

interface Spec {
  id: string;
  /** A stored Compose edit, so the player's overlay rendering can be reviewed. */
  videoEdit?: StoredVideoEdit;
  by: A;
  type: FeedPublication["typeLabel"];
  headline: string;
  deck?: string;
  ticker?: string;
  dir?: Direction;
  sector?: string;
  theme?: string;
  secs: number;
  hours: number;
  views: number;
  locked?: boolean[];
  access?: FeedPublication["access"];
}

const SPECS: Spec[] = [
  {
    id: "x1",
    videoEdit: {
      version: 1,
      durationSeconds: 48,
      trimStart: 0,
      trimEnd: 48,
      overlays: [
        { id: "ov-t1", kind: "text", start: 1, end: 6, text: "Power, not the wafer start", position: 7, size: "md" },
        {
          id: "ov-c1",
          kind: "visual",
          start: 4,
          end: 12,
          source: { type: "card", cardId: "x1-kill", label: "Kill switch" },
          mode: "inset",
          position: 3,
          size: 0.5,
          opacity: 1,
        },
        { id: "ov-t2", kind: "text", start: 14, end: 20, text: "The queue is the gate", position: 8, size: "lg" },
      ],
      cards: [
        {
          id: "x1-kill",
          kind: "kill_switch",
          locked: false,
          payload: { conditions: [{ text: "Lead times below 20 weeks", ink: "plain" }, { text: "Hyperscaler capex guide cut", ink: "plain" }] },
        },
      ],
    }, by: KENJI, type: "VIDEO", headline: "Nvidia: power, not wafers, is gating the next leg", deck: "Packaging slots and substation queues are setting the delivery schedule.", ticker: "NVDA", dir: "long", sector: "Semiconductors", secs: 22, hours: 2, views: 6400, locked: [false, false, true, true, true, true, true, true], access: "free" },
  { id: "x2", by: CLARA, type: "VIDEO", headline: "Alphabet: search is holding up, and the capex line is the part I am underwriting", deck: "Query growth is fine. The spend attached to it is the question.", ticker: "GOOGL", dir: "long", sector: "Internet", secs: 18, hours: 4, views: 2600 },
  { id: "x3", by: PRIYA, type: "BRIEF", headline: "PayPal: branded checkout stopped shrinking, which is the only fact I needed", ticker: "PYPL", dir: "long", sector: "Financials", secs: 40, hours: 5, views: 610 },
  {
    id: "x4",
    // Trimmed to 4s to 17s of the 20s demo clip, with a locked card placed
    // as an overlay: the player must start at 4s and draw the card sealed.
    videoEdit: {
      version: 1,
      durationSeconds: 20,
      trimStart: 4,
      trimEnd: 17,
      overlays: [
        {
          id: "ov-l1",
          kind: "visual",
          start: 4,
          end: 12,
          source: { type: "card", cardId: "x4-locked", label: "Auto margin" },
          mode: "inset",
          position: 5,
          size: 0.55,
          opacity: 1,
        },
      ],
      cards: [
        {
          id: "x4-locked",
          kind: "kill_switch",
          locked: true,
          payload: { conditions: [{ text: "LOCKED-OVERLAY-SECRET auto margin ex-credits below 15%", ink: "plain" }] },
        },
      ],
    },
    by: DANIEL, type: "VIDEO", headline: "Tesla: I am short the auto margin, not the energy contract", deck: "Storage is a good business. It is not large enough to justify the multiple.", ticker: "TSLA", dir: "short", sector: "Autos", secs: 20, hours: 7, views: 3900, locked: [false, true, true, true, true, true, true, true], access: "free" },
  { id: "x5", by: MIRA, type: "THESIS", headline: "Eaton: the transformer backlog is a decade, not a cycle", ticker: "ETN", dir: "long", sector: "Industrials", secs: 210, hours: 6, views: 990 },
  { id: "x6", by: KENJI, type: "BRIEF", headline: "Micron: HBM contracts held while commodity DRAM did not", ticker: "MU", dir: "long", sector: "Semiconductors", secs: 48, hours: 9, views: 980 },
  { id: "x7", by: JONAH, type: "BRIEF", headline: "Chevron: the Hess integration is the work, and it is not done", ticker: "CVX", dir: "hold", sector: "Energy", secs: 40, hours: 10, views: 480 },
  { id: "x8", by: MARCUS, type: "THESIS", headline: "Caterpillar: the order book is a grid story that the cycle screen misses", ticker: "CAT", dir: "long", sector: "Industrials", secs: 180, hours: 12, views: 1600 },
  { id: "x9", by: PRIYA, type: "THESIS", headline: "Visa: value-added services are the line that regulation does not touch", ticker: "V", dir: "long", sector: "Financials", secs: 200, hours: 14, views: 1680 },
  { id: "x10", by: HELEN, type: "THESIS", headline: "AMD: the hardware can win the benchmark and still lose the deployment", ticker: "AMD", dir: "short", sector: "Semiconductors", secs: 240, hours: 20, views: 2700 },
  { id: "x11", by: MIRA, type: "THESIS", headline: "Deere: the agriculture downcycle is the one the screen sees", ticker: "DE", dir: "long", sector: "Industrials", secs: 160, hours: 22, views: 610 },
  { id: "x12", by: NOA, type: "BRIEF", headline: "Tower: specialty foundry utilisation turned before the commentary did", ticker: "TSEM.TA", dir: "long", sector: "Semiconductors", secs: 36, hours: 26, views: 220 },
  { id: "x13", by: JONAH, type: "THESIS", headline: "Exxon: Guyana's breakeven is below the number the sector multiple implies", ticker: "XOM", dir: "long", sector: "Energy", secs: 175, hours: 30, views: 1420 },
  { id: "x14", by: PRIYA, type: "THESIS", headline: "Coinbase: the take rate is a volume bet wearing a subscription costume", ticker: "COIN", dir: "short", sector: "Financials", secs: 150, hours: 33, views: 1900 },
  { id: "x15", by: HELEN, type: "BRIEF", headline: "ASML: bookings have turned, and the high-NA debate can wait", ticker: "ASML", dir: "long", sector: "Semiconductors", secs: 55, hours: 40, views: 1200 },
  { id: "x16", by: KENJI, type: "THESIS", headline: "TSMC: the N2 ramp is a utilisation story, not a demand story", ticker: "TSM", dir: "long", sector: "Semiconductors", secs: 210, hours: 44, views: 2100 },
  { id: "x17", by: JONAH, type: "THESIS", headline: "ConocoPhillips: the shareholder return is the operating plan, not a surplus", ticker: "COP", dir: "long", sector: "Energy", secs: 140, hours: 50, views: 760 },
  { id: "x18", by: NOA, type: "BRIEF", headline: "A foundry supplier's note on Kenji's Nvidia piece", ticker: "NVDA", dir: "long", sector: "Semiconductors", secs: 32, hours: 52, views: 140 },
  { id: "x19", by: JONAH, type: "BRIEF", headline: "SLB: international rigs are rolling over, and the guide still assumes they are not", ticker: "SLB", dir: "short", sector: "Energy", secs: 48, hours: 60, views: 690 },
  { id: "x20", by: MARCUS, type: "BRIEF", headline: "JPMorgan: nothing wrong with it, and nothing to add", ticker: "JPM", dir: "hold", sector: "Financials", secs: 42, hours: 66, views: 890 },
  { id: "x21", by: AMIRA, type: "THESIS", headline: "Eli Lilly: the constraint is fill-finish, not the trial", ticker: "LLY", dir: "long", sector: "Healthcare", secs: 190, hours: 70, views: 2800 },
  { id: "x22", by: HELEN, type: "THESIS", headline: "Applied Materials: etch intensity is the quiet part of the AI build", ticker: "AMAT", dir: "long", sector: "Semiconductors", secs: 170, hours: 80, views: 980 },
  { id: "x23", by: LEAH, type: "THESIS", headline: "Costco: the membership fee is the business, and the last increase has not fully landed", ticker: "COST", dir: "long", sector: "Consumer", secs: 150, hours: 90, views: 1100 },
  { id: "x24", by: KENJI, type: "THESIS", headline: "Arm: the royalty mix is where the model is thin", ticker: "ARM", dir: "long", sector: "Semiconductors", secs: 160, hours: 100, views: 1540 },
  { id: "x25", by: PRIYA, type: "BRIEF", headline: "Mastercard: same industry, fuller price", ticker: "MA", dir: "hold", sector: "Financials", secs: 38, hours: 110, views: 540 },
  { id: "x26", by: HELEN, type: "VIDEO", headline: "Broadcom: custom accelerators are outgrowing the merchant GPU story", ticker: "AVGO", dir: "long", sector: "Semiconductors", secs: 17, hours: 26, views: 5100 },
  { id: "x27", by: LEAH, type: "VIDEO", headline: "Apple: services are doing the work the iPhone unit is not", ticker: "AAPL", dir: "long", sector: "Hardware", secs: 18, hours: 34, views: 3600 },
  { id: "x28", by: MARCUS, type: "VIDEO", headline: "Microsoft: Azure AI revenue has crossed the depreciation line", ticker: "MSFT", dir: "long", sector: "Software", secs: 19, hours: 18, views: 4800 },
  { id: "x29", by: DANIEL, type: "VIDEO", headline: "Amazon: AWS is no longer the line that has to apologise for retail", ticker: "AMZN", dir: "long", sector: "Internet", secs: 20, hours: 15, views: 4200 },
  { id: "x30", by: NATHAN, type: "VIDEO", headline: "Meta: the company is converting attention, not growing it", ticker: "META", dir: "long", sector: "Internet", secs: 19, hours: 12, views: 4500 },
];

export function fixturePublications(): FeedPublication[] {
  return SPECS.map((s, i) => {
    const badge = ["VIDEO", s.type === "THESIS" ? "THESIS" : null].filter(Boolean).join(" · ");
    // The local clips have a ticker burned into the picture. Play the clip that
    // matches the publication, and fall back to the row index only when none does.
    const CLIP_FOR: Record<string, number> = { NVDA: 0, AAPL: 1, MSFT: 2, AMZN: 3, META: 4, TSLA: 5, GOOGL: 6, AVGO: 7 };
    const clip = demoClipPath(s.ticker && CLIP_FOR[s.ticker] != null ? CLIP_FOR[s.ticker] : i);
    return {
      id: s.id,
      clipId: `clip-${s.id}`,
      embedUrl: null,
      playbackUrl: clip.src,
      thumbnailUrl: clip.poster,
      captionUrl: null,
      durationSeconds: s.secs,
      // As the server sends it: locked overlay cards arrive emptied.
      videoEdit: sealStoredEdit(s.videoEdit ?? null),
      feedPreviewSeconds: null,
      headline: s.headline,
      deck: s.deck ?? null,
      typeLabel: s.type,
      ticker: s.ticker ?? null,
      direction: s.dir ?? null,
      themeTag: s.theme ?? null,
      sector: s.sector ?? null,
      contentBadge: badge,
      stageMarker: s.hours < 12 && s.views > 2000 ? "TRENDING" : s.by === NOA ? "NEW" : null,
      analyst: s.by,
      access: s.access ?? "free",
      price: s.access === "paid" ? 7 : null,
      cards: s.ticker ? fullStack(s.id, s.ticker, s.locked ?? [], s.access ?? "free") : noteStack(s.id),
      comments: comments(s.id, s.by),
      publishedAt: hoursAgo(s.hours),
    };
  });
}

/** Attention samples for the fixture, so trending ranks the way it would live. */
export function fixtureSample(p: FeedPublication): AttentionSample {
  const spec = SPECS.find((s) => s.id === p.id);
  return { since: p.publishedAt, total: spec?.views ?? 0 };
}
