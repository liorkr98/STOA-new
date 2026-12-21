import Link from "next/link";

/**
 * Index of the fixture routes. Every entry renders a surface with fictional
 * data so populated states can be reviewed without a seeded database.
 */
const ROUTES: { href: string; label: string; note: string }[] = [
  { href: "/dev/landing", label: "Landing", note: "The signed-out root with fixture headlines, verdicts and a wall of faces (tape is live)." },
  { href: "/dev/today", label: "Today", note: "The /home newspaper, signed-in state with a desk and memberships." },
  { href: "/dev/today?state=empty", label: "Today · signed out", note: "No desk, no memberships; the personal lists say so instead of being padded." },
  { href: "/dev/boardrooms", label: "Boardroom · member", note: "Inside Avi's Boardroom as a member: live night on, posts with replies under them, an answer, a locked members-only post, a live recap, the Ask box." },
  { href: "/dev/boardrooms?view=owner", label: "Boardroom · creator", note: "The same Boardroom as its creator: the post box with members' questions to answer, live night controls, Settings and Moderation." },
  { href: "/dev/boardrooms?view=post", label: "Boardroom · post", note: "One post in full with its replies and the reply box." },
  { href: "/dev/boardrooms?view=index", label: "Boardrooms", note: "Your Boardrooms with what is new, live right now, and Boardrooms worth joining by their latest post." },
  { href: "/dev/explore", label: "Explore", note: "The 30-tile wall; click a tile for the Feed player overlay." },
  { href: "/dev/explore?ticker=NVDA", label: "Explore · ticker filter", note: "The EVERY TAKE ON THIS NAME state." },
  { href: "/dev/explore?sector=Semiconductors", label: "Explore · sector filter", note: "Filtered by sector." },
  { href: "/dev/feed", label: "Feed", note: "The player as a page: a stance beside a note with no ticker, locked cards, the Steelman, discussion." },
  { href: "/dev/profile", label: "Profile", note: "The storefront: latest or pinned lead, then everything with subject and type filters. ?state=new|one|empty, ?pinned=r4, ?clip=processing, ?viewer=self|subscribed." },
  { href: "/dev/profile?boardroom=live", label: "Profile · with a Boardroom", note: "The Boardroom button with its live dot and the From the Boardroom block. ?boardroom=1 for the latest post instead of a live night." },
  { href: "/dev/profile?state=new", label: "Profile · new analyst", note: "Two publications, deliberately sparse." },
  { href: "/dev/profile?clip=processing", label: "Profile · clip processing", note: "The lead's clip is still being prepared: the media area stays and says so." },
  { href: "/dev/today?lead=processing", label: "Today · clip processing", note: "The lead publication's clip is on the way; the frame stays instead of the row going written." },
  { href: "/dev/report", label: "Publication page", note: "A thesis with its clip, key figures, a pull quote, cards in the text, a sealed card, the EDITED marker and the discussion." },
  { href: "/dev/report?access=subscribers", label: "Publication · locked", note: "A members piece for a signed-out reader: the page fades into Subscribe." },
  { href: "/dev/report?access=paid", label: "Publication · paid", note: "A paid piece members may also open: Subscribe beside a one-time unlock." },
  { href: "/dev/report?ticker=none&clip=none", label: "Publication · no stance, no clip", note: "A written piece anchored on a theme." },
  { href: "/dev/video-states", label: "Video states", note: "The report page's processing and failed frames, and the small processing thumb, at the sizes they ship." },
  { href: "/dev/studio", label: "Publications", note: "A creator's list with a draft, a piece with a stance, a note with none and an archived piece; hover a row for its actions." },
  { href: "/dev/compose", label: "Compose · type picker", note: "The first screen: three types by purpose and four drafts along their spines." },
  { href: "/dev/compose?shape=stance", label: "Compose · stance", note: "A thesis draft carrying NVDA long: open Stance from the publish screen's features menu." },
  { href: "/dev/compose?shape=thesis", label: "Compose · thesis", note: "A thesis at its tags step with the type-to-narrow tag list, then the publish screen's features menu with cards added and a stance to add." },
  { href: "/dev/compose?shape=brief", label: "Compose · brief", note: "A brief at its headline step, with where the line travels." },
  { href: "/dev/compose?shape=video", label: "Compose · video", note: "A new video from its first step: the rung, then the spine." },
  { href: "/dev/compose-refresh", label: "Compose · refresh and crash", note: "The workspace mounted from an async server page under a loading boundary, with buttons that replay a save's router refresh and crash the current step, to prove neither loses the creator's place." },
  { href: "/dev/markets", label: "Stock page", note: "A stock page with its chart, publications, fundamentals and peers in the block rule." },
  { href: "/dev/reader", label: "Following", note: "The reader's follows in the block rule; ?view=library and ?view=inbox for the other two." },
  { href: "/dev/stoa-etf", label: "Stoa ETF", note: "The Today band and the ETF page, fictional data; ?state=showcase has no creators to name." },
  { href: "/dev/dispatch", label: "Dispatch", note: "The public dispatch page with fixture stories." },
  { href: "/dev/editor", label: "Editor", note: "The Tiptap report editor with sample blocks." },
  { href: "/dev/components", label: "Components", note: "Shared primitives: chips, buttons, cards." },
  { href: "/dev/marks", label: "Marks", note: "Wordmark and brand marks." },
  { href: "/dev/chart-read", label: "Chart read", note: "The price chart against sample candles." },
];

export default function DevIndexPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-12">
      <p className="t-meta">Fixture routes</p>
      <h1 className="mt-2 font-display text-headline font-semibold tracking-tight">Every surface, with fictional data</h1>
      <p className="mt-2 text-body text-text-mute">
        Fictional analysts, invented headlines, no portraits, no real videos. Nothing here reads or writes real user data.
        On the live site, open any of these once with <span className="num">?dev=1</span> and they stay open on this browser for 30 days.
      </p>
      <ul className="mt-8 flex flex-col divide-y divide-[var(--border)]">
        {ROUTES.map((r) => (
          <li key={r.href} className="py-3">
            <Link href={r.href} className="focus-ring rounded font-display text-title font-semibold tracking-tight hover:underline">
              {r.label}
            </Link>
            <span className="num ml-3 text-ticker text-text-mute">{r.href}</span>
            <p className="mt-0.5 text-body text-text-mute">{r.note}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
