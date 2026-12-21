import { DevPrivateShell } from "../_private-shell";
import { FollowingView, type FollowCreator } from "@/components/following/following-view";
import { LibraryView, type LibraryItem } from "@/components/library/library-view";
import { InboxView, type InboxItem } from "@/components/inbox/inbox-view";

/**
 * Dev-only reader pages in the block rule: `?view=following` (default),
 * `?view=library` and `?view=inbox`, each with fictional rows so the coral
 * edge, the one coral word and the one coral pill per tile can be reviewed
 * without a signed-in account.
 */

const CREATORS: FollowCreator[] = [
  { id: "c1", href: "/dev/profile", name: "Helen Cho", initials: "HC", specialty: "Semiconductors", pubs: "14 publications · 2 this week" },
  { id: "c2", href: "/dev/profile", name: "Kenji Mori", initials: "KM", specialty: "Semiconductors", pubs: "31 publications · 1 this week" },
  { id: "c3", href: "/dev/profile", name: "Mira Solberg", initials: "MS", specialty: "Grid equipment", pubs: "9 publications" },
  { id: "c4", href: "/dev/profile", name: "Jonah Ellis", initials: "JE", specialty: "Energy", pubs: "22 publications · 3 this week" },
];

const base = {
  analystHref: "/dev/profile",
  sub: null,
  subHref: null,
  saved: true,
};

const LIBRARY: LibraryItem[] = [
  {
    ...base, id: "l1", href: "/dev/report", typeLabel: "THESIS", tag: "NVDA", tagIsTicker: true, badge: "VIDEO",
    title: "Nvidia: power, not wafers, is gating the next leg", deck: "Packaging slots and substation queues are setting the delivery schedule.",
    analystName: "Kenji Mori", analystInitials: "KM", state: "Free", chipTone: "outline", locked: false, owned: false, free: true,
  },
  {
    ...base, id: "l2", href: "/dev/report?access=paid", typeLabel: "THESIS", tag: "AMAT", tagIsTicker: true, badge: "CARDS",
    title: "Applied Materials: etch intensity is the quiet part of the AI build", deck: "More process steps per wafer, not more wafers.",
    analystName: "Helen Cho", analystInitials: "HC", state: "$9", chipTone: "outline", locked: true, owned: false, free: false,
    sub: "Or subscribe to Helen", subHref: "/dev/profile",
  },
  {
    ...base, id: "l3", href: "/dev/report", typeLabel: "BRIEF", tag: "Grid equipment", tagIsTicker: false, badge: "NOTE",
    title: "Transformer backlogs are a two-year story, not a two-quarter one", deck: null,
    analystName: "Mira Solberg", analystInitials: "MS", state: "Owned", chipTone: "ink", locked: false, owned: true, free: false, saved: false,
  },
];

const INBOX: InboxItem[] = [
  { id: "i1", zone: "needs", category: "money", title: "Your subscription to Helen Cho renews in 3 days.", timeLabel: "2h", read: false, href: "/subscriptions", action: "Review", demo: true },
  { id: "i2", zone: "needs", category: "publications", title: "Kenji Mori published a thesis on NVDA.", timeLabel: "5h", read: false, href: "/dev/report", action: "Read", demo: true },
  { id: "i3", zone: "good", category: "social", title: "Mira Solberg replied to your comment.", timeLabel: "1d", read: true, href: "/dev/report", action: "See reply", demo: true },
  { id: "i4", zone: "good", category: "audience", title: "You unlocked Applied Materials: etch intensity.", timeLabel: "2d", read: true, href: null, action: null, confirmed: true, demo: true },
];

export default async function DevReaderPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view = "following" } = await searchParams;
  return (
    <DevPrivateShell rail>
      {view === "library" ? (
        <LibraryView items={LIBRARY} />
      ) : view === "inbox" ? (
        <InboxView items={INBOX} isAnalyst={false} />
      ) : (
        <FollowingView creators={CREATORS} />
      )}
    </DevPrivateShell>
  );
}
