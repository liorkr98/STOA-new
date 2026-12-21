import { DevAppShell } from "@/app/dev/_app-shell";
import { STOA_RULES } from "@/lib/communities/rules";
import type { BoardroomMessage, LiveNight } from "@/lib/db/boardrooms";
import { buttonClass } from "@/components/ui/button";
import { BoardroomView, SHOWS, type BoardroomShow, type ScrollItem, type Viewer } from "@/components/boardrooms/boardroom-view";
import { BoardroomsIndex, type RoomSummary } from "@/components/boardrooms/boardrooms-index";
import { PostCard } from "@/components/boardrooms/post-card";
import { ReplyThread } from "@/components/boardrooms/reply-thread";

const C = "00000000-0000-4000-8000-0000000000c1";
const AVI = { id: "u-avi", name: "Avi Levin", handle: null, avatarUrl: null };
const PEOPLE = [
  AVI,
  { id: "u-noa", name: "Noa Peretz", handle: null, avatarUrl: null },
  { id: "u-dan", name: "Dan Cohen", handle: null, avatarUrl: null },
  { id: "u-maya", name: "Maya Gold", handle: null, avatarUrl: null },
];

const hoursAgo = (h: number) => new Date(Date.UTC(2026, 11, 21, 18) - h * 3600_000).toISOString();

function msg(id: string, over: Partial<BoardroomMessage>): BoardroomMessage {
  return {
    id,
    community_id: C,
    author_id: "u-avi",
    kind: "post",
    title: null,
    body: "",
    members_only: false,
    parent_id: null,
    live_id: null,
    question_id: null,
    attachment: null,
    ticker: null,
    direction: null,
    chart_range: null,
    chart_level: null,
    publication_id: null,
    poll_id: null,
    created_at: hoursAgo(1),
    edited_at: null,
    held_at: null,
    held_reason: null,
    hidden_at: null,
    removed_at: null,
    ...over,
  };
}

const POSTS = [
  msg("p1", {
    title: "Why I'm still long NVDA into the print",
    body: "Data center guidance is the only number that matters on Wednesday. Supply is easing, Blackwell is shipping in volume, and the street is still modelling last quarter's margins. I'm holding through it.",
    attachment: "stance",
    ticker: "NVDA",
    direction: "long",
    created_at: hoursAgo(2),
  }),
  msg("p2", {
    title: "The one chart I keep coming back to",
    body: "TSMC's monthly sales against the SOX. When the two split, the index catches up to the fab, not the other way round.",
    attachment: "ticker",
    ticker: "TSM",
    created_at: hoursAgo(9),
  }),
  msg("p3", {
    body: "Short answer: I trimmed, I didn't sell. The position is half what it was in October, and the rest stays until the capex numbers turn.",
    question_id: "q1",
    created_at: hoursAgo(26),
  }),
];

const REPLIES = [
  msg("r1", { kind: "reply", parent_id: "p1", author_id: "u-noa", body: "Same view here. The gaming segment is noise this quarter.", created_at: hoursAgo(1.5) }),
  msg("r2", { kind: "reply", parent_id: "p1", author_id: "u-avi", body: "Agreed, I'd ignore it entirely.", created_at: hoursAgo(1.2) }),
  msg("r3", { kind: "reply", parent_id: "p1", author_id: "u-dan", body: "What would make you change your mind before the print?", created_at: hoursAgo(1), attachment: "stance", ticker: "NVDA", direction: "hold" }),
];

const LIVE_ON: LiveNight = { id: "l1", community_id: C, title: "NVDA earnings night", members_only: false, scheduled_for: null, started_at: hoursAgo(0.3), ended_at: null, created_at: hoursAgo(5) };
const LIVE_NEXT: LiveNight = { id: "l2", community_id: C, title: "Fed day, what it means for semis", members_only: true, scheduled_for: "2027-01-28T19:00:00Z", started_at: null, ended_at: null, created_at: hoursAgo(5) };
const LIVE_PAST: LiveNight = { id: "l3", community_id: C, title: "Micron's quarter, live", members_only: false, scheduled_for: null, started_at: hoursAgo(80), ended_at: hoursAgo(78), created_at: hoursAgo(90) };

/**
 * Dev-only: Boardrooms with fictional data. ?view=member (default), owner,
 * visitor, subscriber, post or index. ?show= filters the scroll as on the page.
 */
export default async function DevBoardrooms({ searchParams }: { searchParams: Promise<{ view?: string; show?: string }> }) {
  const { view = "member", show: rawShow } = await searchParams;
  const show: BoardroomShow = SHOWS.some((s) => s.key === rawShow) ? (rawShow as BoardroomShow) : "all";

  if (view === "index") return <DevAppShell communitiesOn>{index()}</DevAppShell>;
  if (view === "post") {
    return (
      <DevAppShell communitiesOn>
        <article className="mx-auto w-full max-w-2xl py-8 sm:py-12">
          <p className="t-meta">Avi&apos;s Boardroom</p>
          <div className="mt-4">
            <PostCard post={POSTS[0]} creator={AVI} href="#" counts={{ replies: 3, likes: 41, liked: true }} canLike isAuthed full />
          </div>
          <ReplyThread
            slug="avis-boardroom"
            postId="p1"
            creatorId="u-avi"
            initialReplies={REPLIES}
            initialAuthors={PEOPLE}
            counts={{ r1: { replies: 0, likes: 6, liked: false }, r3: { replies: 0, likes: 2, liked: false } }}
            me={PEOPLE[3]}
            canReply
            blockedReason={null}
          />
        </article>
      </DevAppShell>
    );
  }

  const viewer: Viewer = view === "owner" ? "owner" : view === "visitor" ? "visitor" : "member";
  const subscriber = view === "subscriber";
  const seesMembers = subscriber || viewer === "owner";
  const items: ScrollItem[] = [
    ...POSTS.filter((p) => show === "all" || (show === "answers" && p.question_id)).map(
      (post): ScrollItem => ({
        type: "post",
        at: post.created_at,
        post,
        counts: { replies: post.id === "p1" ? 3 : 1, likes: post.id === "p1" ? 41 : 12, liked: false },
        preview: post.id === "p1" ? REPLIES.slice(0, 2) : [],
        question: post.question_id ? { id: "q1", community_id: C, author_id: "u-maya", body: "Did you sell your AMD after the guidance cut?", created_at: hoursAgo(30), answered_post_id: "p3", hidden_at: null } : null,
        questionAuthor: post.question_id ? PEOPLE[3] : null,
      }),
    ),
    ...(show === "all" || show === "members"
      ? seesMembers
        ? [
            {
              type: "post" as const,
              at: hoursAgo(5),
              post: msg("p4", { title: "My full semis book, with sizes", body: "Members only: every position, its size and what would make me close it.", members_only: true, created_at: hoursAgo(5) }),
              counts: { replies: 8, likes: 30, liked: false },
              preview: [],
            },
          ]
        : [{ type: "locked" as const, at: hoursAgo(5), post: { id: "p4", title: "My full semis book, with sizes", created_at: hoursAgo(5), attachment: null } }]
      : []),
    ...(show === "all" || show === "lives" ? [{ type: "recap" as const, at: LIVE_PAST.ended_at!, live: LIVE_PAST, turnout: 212 }] : []),
  ].sort((a, b) => b.at.localeCompare(a.at));

  return (
    <DevAppShell communitiesOn>
      <BoardroomView
        slug="avis-boardroom"
        name="Avi's Boardroom"
        about="Daily notes on semis and AI infrastructure. I post what I'm watching, answer your questions on Sundays and go live on earnings nights."
        founding
        memberCount={1340}
        creator={AVI}
        viewer={viewer}
        subscriber={subscriber}
        subscribeHref="#"
        joinControl={viewer === "visitor" ? <span className={buttonClass("ink", "md")}>Join</span> : <span className={buttonClass("subtle", "md")}>Joined</span>}
        show={show}
        items={items}
        authors={PEOPLE}
        lives={{ open: LIVE_ON, upcoming: [LIVE_NEXT] }}
        askQuestions={[
          { id: "q2", body: "How are you thinking about ASML after the export news?", asked: 23, mine: false },
          { id: "q3", body: "Would you add to AMD below 120?", asked: 9, mine: true },
        ]}
        openQuestions={[
          { id: "q2", body: "How are you thinking about ASML after the export news?", asked: 23, askedBy: "Dan Cohen" },
          { id: "q3", body: "Would you add to AMD below 120?", asked: 9, askedBy: "Maya Gold" },
        ]}
        stoaRules={STOA_RULES}
        ownRules={[{ title: "Stay on topic", body: "Semis, AI and the companies around them." }]}
      />
    </DevAppShell>
  );
}

function room(id: string, name: string, creator: string, members: number, latest: BoardroomMessage | null, newPosts = 0, tags: string[] = []): RoomSummary {
  return {
    id,
    slug: id,
    name,
    founding: id === "avis-boardroom",
    memberCount: members,
    tags,
    creator: { id: `u-${id}`, name: creator, handle: null, avatarUrl: null },
    latest,
    newPosts,
    joined: newPosts > 0 || id === "avis-boardroom",
  };
}

function index() {
  const avi = room("avis-boardroom", "Avi's Boardroom", "Avi Levin", 1340, POSTS[0], 3, ["Semis", "AI"]);
  const found = [
    room("ruths-boardroom", "Ruth's Boardroom", "Ruth Adler", 860, msg("x1", { title: "Banks into the stress tests", body: "Three regionals I think the market has wrong, and the one number I'm watching in each.", created_at: hoursAgo(3) }), 0, ["Banks", "Rates"]),
    room("omers-boardroom", "Omer's Boardroom", "Omer Katz", 420, msg("x2", { body: "Oil under 70 is a gift for the airlines. Here's the spread I'm using.", attachment: "stance", ticker: "DAL", direction: "long", created_at: hoursAgo(6) }), 0, ["Energy"]),
    room("lis-boardroom", "Li's Boardroom", "Li Wen", 2210, msg("x3", { title: "Members: the full China consumer book", members_only: true, created_at: hoursAgo(12) }), 0, ["China", "Consumer"]),
    room("sams-boardroom", "Sam's Boardroom", "Sam Ortiz", 150, msg("x4", { title: "Why I don't own any of the Mag 7", body: "Not a bear case. A sizing case. When seven names are a third of the index, owning the index is already a big bet on them. I'd rather own what's left over.", created_at: hoursAgo(20) }), 0, ["Small caps"]),
    room("talias-boardroom", "Talia's Boardroom", "Talia Ben", 690, msg("x5", { body: "Answering the question I got most this week: no, I'm not adding to TSLA here.", question_id: "q", created_at: hoursAgo(30) }), 0, ["EVs"]),
  ];
  return (
    <BoardroomsIndex
      dateline="Monday, December 21, 2026"
      mine={[avi, room("ruths-boardroom", "Ruth's Boardroom", "Ruth Adler", 860, found[0].latest, 1)]}
      live={[{ live: LIVE_ON, room: avi }]}
      found={found}
      tags={["Semis", "Banks", "Energy", "China", "Small caps"]}
      openYours={null}
    />
  );
}
