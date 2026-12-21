import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarClock, Radio, Settings, ShieldCheck } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { buttonClass } from "@/components/ui/button";
import { cardClass } from "@/components/ui/card";
import { Chip, coralPill } from "@/components/ui/chip";
import { RuleList } from "@/components/communities/join-button";
import { cn } from "@/lib/design/cn";
import { sinceLabel } from "@/lib/today/format";
import type { ChatAuthor } from "@/lib/communities/chat";
import type { CommunityRule } from "@/lib/communities/rules";
import type { BoardroomMessage, BoardroomQuestion, LiveNight, LockedPost, MessageCounts } from "@/lib/db/boardrooms";
import type { Poll } from "@/lib/db/polls";
import { AskBox, type AskQuestion } from "./ask-box";
import { LockedCard } from "./locked-card";
import { LiveStateButton, NewLiveNight } from "./live-controls";
import { PostCard } from "./post-card";
import { PostComposer, type OpenQuestion } from "./post-composer";

export type BoardroomShow = "all" | "answers" | "lives" | "members";

export const SHOWS: { key: BoardroomShow; label: string }[] = [
  { key: "all", label: "Everything" },
  { key: "answers", label: "Answers" },
  { key: "lives", label: "Live nights" },
  { key: "members", label: "Members only" },
];

export type ScrollItem =
  | {
      type: "post";
      at: string;
      post: BoardroomMessage;
      counts?: MessageCounts;
      preview: BoardroomMessage[];
      question?: BoardroomQuestion | null;
      questionAuthor?: ChatAuthor | null;
      poll?: Poll | null;
    }
  | { type: "locked"; at: string; post: LockedPost }
  | { type: "recap"; at: string; live: LiveNight; turnout: number };

export type Viewer = "signed_out" | "visitor" | "member" | "owner" | "removed";

/**
 * Inside a Boardroom: the creator's scroll of posts with members' replies
 * under each, the live night if one is on, and a rail to ask the creator,
 * see what is coming up and read the rules.
 */
export function BoardroomView({
  slug,
  name,
  about,
  founding,
  memberCount,
  creator,
  viewer,
  subscriber,
  subscribeHref,
  joinControl,
  show,
  items,
  authors,
  lives,
  askQuestions,
  openQuestions,
  stoaRules,
  ownRules,
}: {
  slug: string;
  name: string;
  about: string;
  founding: boolean;
  memberCount: number;
  creator: ChatAuthor | null;
  viewer: Viewer;
  subscriber: boolean;
  subscribeHref: string;
  joinControl: ReactNode;
  show: BoardroomShow;
  items: ScrollItem[];
  authors: ChatAuthor[];
  lives: { open: LiveNight | null; upcoming: LiveNight[] };
  askQuestions: AskQuestion[];
  openQuestions: OpenQuestion[];
  stoaRules: readonly CommunityRule[];
  ownRules: CommunityRule[];
}) {
  const authorMap = new Map(authors.map((a) => [a.id, a]));
  const firstName = (creator?.name ?? "the creator").split(" ")[0];
  const isOwner = viewer === "owner";
  const isMember = viewer === "member" || isOwner;
  const href = (key: BoardroomShow) => (key === "all" ? `/boardrooms/${slug}` : `/boardrooms/${slug}?show=${key}`);
  const live = lives.open;

  return (
    <article className="mx-auto w-full max-w-[var(--w-wide)] py-8 sm:py-12">
      <Link href="/boardrooms" className="t-meta focus-ring rounded-button hover:text-text">
        Boardrooms
      </Link>

      <header className="mt-4 flex flex-col gap-5 border-b border-border pb-7 md:flex-row md:items-end md:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar src={creator?.avatarUrl} name={creator?.name ?? "Creator"} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="t-headline">{name}</h1>
              {founding && <Chip className="border-border-strong text-text">Founding</Chip>}
            </div>
            <p className="t-meta mt-1">
              {creator?.handle ? (
                <Link href={`/analyst/${creator.handle}`} className="focus-ring rounded-button hover:text-text">
                  {creator.name}&apos;s profile
                </Link>
              ) : (
                creator?.name
              )}
              <span aria-hidden> · </span>
              {memberCount === 1 ? "1 member" : `${memberCount.toLocaleString("en-US")} members`}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isOwner ? (
            <>
              <Link href={`/boardrooms/${slug}/moderation`} className={buttonClass("ghost", "sm")}>
                <ShieldCheck size={15} aria-hidden />
                Moderation
              </Link>
              <Link href={`/boardrooms/${slug}/settings`} className={buttonClass("ghost", "sm")}>
                <Settings size={15} aria-hidden />
                Settings
              </Link>
            </>
          ) : (
            <>
              {joinControl}
              {subscriber ? (
                <span className={buttonClass("subtle", "md")}>Subscribed</span>
              ) : (
                <Link href={subscribeHref} className={buttonClass("coral", "md")}>
                  Subscribe
                </Link>
              )}
            </>
          )}
        </div>
      </header>

      <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          {isOwner && <PostComposer slug={slug} questions={openQuestions} />}

          {live && (
            <section aria-label="Live now" className={cn(cardClass, "flex flex-wrap items-center gap-4 border-t-[6px] border-t-coral p-5")}>
              <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full bg-coral" />
              <div className="min-w-0 flex-1">
                <p className="t-meta">Live now{live.members_only ? " · members only" : ""}</p>
                <h2 className="t-title">{live.title}</h2>
              </div>
              {isOwner && <LiveStateButton slug={slug} liveId={live.id} state="end" />}
              <Link href={`/boardrooms/${slug}/live/${live.id}`} className={coralPill}>
                Jump in
              </Link>
            </section>
          )}

          <nav aria-label="Show" className="flex flex-wrap gap-2">
            {SHOWS.map((s) => (
              <Link
                key={s.key}
                href={href(s.key)}
                aria-current={s.key === show ? "page" : undefined}
                className={buttonClass(s.key === show ? "ink" : "subtle", "sm")}
              >
                {s.label}
              </Link>
            ))}
          </nav>

          {items.length === 0 ? (
            <p className="t-meta rounded-panel border border-dashed border-border-strong p-8 text-center">
              {isOwner ? "Nothing here yet. Your first post starts the Boardroom." : "Nothing here yet."}
            </p>
          ) : (
            <ol className="flex flex-col gap-5">
              {items.map((item) => (
                <li key={`${item.type}-${item.type === "recap" ? item.live.id : item.post.id}`}>
                  {item.type === "post" ? (
                    <PostCard
                      post={item.post}
                      creator={creator}
                      href={`/boardrooms/${slug}/p/${item.post.id}`}
                      counts={item.counts}
                      preview={item.preview}
                      authors={authorMap}
                      question={item.question}
                      questionAuthor={item.questionAuthor}
                      poll={item.poll}
                      canLike={isMember}
                      isAuthed={viewer !== "signed_out"}
                    />
                  ) : item.type === "locked" ? (
                    <LockedCard post={item.post} creator={creator} subscribeHref={subscribeHref} />
                  ) : (
                    <RecapCard slug={slug} live={item.live} turnout={item.turnout} creator={creator} />
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          <section aria-labelledby="ask" className={cn(cardClass, "p-5")}>
            <h2 id="ask" className="t-title">
              Ask {firstName}
            </h2>
            <p className="t-meta mb-4 mt-1">{firstName} answers the most asked ones as posts.</p>
            {isOwner ? (
              <p className="t-meta">Members&apos; questions show above your scroll, ready to answer.</p>
            ) : (
              <AskBox
                slug={slug}
                firstName={firstName}
                questions={askQuestions}
                canAsk={viewer === "member"}
                blockedReason={
                  viewer === "signed_out" ? "Sign in and join to ask." : viewer === "removed" ? "You were removed from this Boardroom." : "Join to ask."
                }
              />
            )}
          </section>

          <section aria-labelledby="coming-up" className={cn(cardClass, "p-5")}>
            <h2 id="coming-up" className="t-title">
              Coming up
            </h2>
            {lives.upcoming.length === 0 ? (
              <p className="t-meta mt-2">No live night planned yet.</p>
            ) : (
              <ul className="mt-3 flex flex-col gap-3">
                {lives.upcoming.map((l) => (
                  <li key={l.id} className="flex items-start gap-3">
                    <CalendarClock size={18} aria-hidden className="mt-0.5 shrink-0 text-text-mute" />
                    <div className="min-w-0 flex-1">
                      <p className="text-body font-semibold">{l.title}</p>
                      <p className="t-meta" suppressHydrationWarning>
                        {l.scheduled_for ? whenLabel(l.scheduled_for) : "Soon"}
                        {l.members_only ? " · members only" : ""}
                      </p>
                      {isOwner && (
                        <div className="mt-2">
                          <LiveStateButton slug={slug} liveId={l.id} state="start" />
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {isOwner && !live && (
              <div className="mt-4">
                <NewLiveNight slug={slug} />
              </div>
            )}
          </section>

          {!isOwner && (
            <section aria-labelledby="one-sub" className={cn(cardClass, "p-5")}>
              <h2 id="one-sub" className="t-title">
                One subscription, all of {firstName}
              </h2>
              <p className="t-meta mt-1">
                Subscribing to {firstName} opens the members-only posts, the replies under them and the members-only live nights here, plus
                everything members-only on {firstName}&apos;s profile.
              </p>
              {!subscriber && (
                <Link href={subscribeHref} className={cn(buttonClass("ghost", "sm"), "mt-4")}>
                  See the subscription
                </Link>
              )}
            </section>
          )}

          {about && (
            <section aria-labelledby="about" className="px-1">
              <h2 id="about" className="t-title">
                About
              </h2>
              <p className="mt-2 text-body">{about}</p>
            </section>
          )}

          <section aria-labelledby="rules" className="px-1">
            <h2 id="rules" className="t-title mb-3">
              Rules
            </h2>
            <RuleList heading="Stoa's rules" rules={stoaRules} />
            {ownRules.length > 0 && <RuleList heading={`${firstName}'s rules`} rules={ownRules} />}
          </section>
        </aside>
      </div>
    </article>
  );
}

function whenLabel(iso: string): string {
  return new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

/** An ended live night, left in the scroll as a short recap. */
function RecapCard({ slug, live, turnout, creator }: { slug: string; live: LiveNight; turnout: number; creator: ChatAuthor | null }) {
  return (
    <article className={cn(cardClass, "p-5 sm:p-6")} aria-label={`Live night recap: ${live.title}`}>
      <p className="flex flex-wrap items-center gap-2 text-ticker">
        <Avatar src={creator?.avatarUrl} name={creator?.name ?? "Creator"} size={32} />
        <span className="font-semibold">{creator?.name ?? "Creator"}</span>
        <span className="text-text-mute">
          Live night recap · <time dateTime={live.ended_at ?? live.created_at} suppressHydrationWarning>{sinceLabel(live.ended_at ?? live.created_at)}</time>
        </span>
        <Radio size={14} aria-hidden className="ml-auto" />
      </p>
      <h2 className="t-title mt-4">
        <Link href={`/boardrooms/${slug}/live/${live.id}`} className="focus-ring rounded-inner hover:underline">
          {live.title}
        </Link>
      </h2>
      <p className="t-meta mt-2">
        {turnout === 1 ? "1 person" : `${turnout.toLocaleString("en-US")} people`} took part{live.members_only ? " · members only" : ""}
      </p>
      <Link href={`/boardrooms/${slug}/live/${live.id}`} className={cn(buttonClass("ghost", "sm"), "mt-4")}>
        Read the night
      </Link>
    </article>
  );
}
