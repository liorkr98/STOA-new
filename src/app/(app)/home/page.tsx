import type { Metadata } from "next";
import { Suspense } from "react";
import { unstable_rethrow } from "next/navigation";
import { TodayPage } from "@/components/today/today-page";
import { TodayNewsSlot } from "@/components/today/today-news-slot";
import { TodayEtfSlot } from "@/components/today/today-etf";
import { TodayShell } from "@/components/today/today-shell";
import { Bone } from "@/components/ui/route-skeletons";
import { todayDateLabel } from "@/lib/today/format";
import { getCycleWindow } from "@/lib/dispatch/cycle";
import { getSessionUserId } from "@/lib/db/auth";
import { buildTodayPage } from "@/lib/today/build-today-page";

export const metadata: Metadata = {
  title: "Today",
  description:
    "Stoa's daily page: the Stoa ETF's day and everything analysts published, in one feed.",
};

async function loadTodayPosts() {
  try {
    const userId = await getSessionUserId();
    return await buildTodayPage(userId);
  } catch (error) {
    unstable_rethrow(error);
    return null;
  }
}

async function TodayPosts() {
  const data = await loadTodayPosts();
  if (!data) {
    return (
      <p className="t-title mt-16 text-center text-text-mute">
        Today posts could not load. Try again in a moment.
      </p>
    );
  }
  return (
    <TodayPage
      data={data}
      framed={false}
      news={
        <Suspense fallback={null}>
          <TodayNewsSlot variant="today" />
        </Suspense>
      }
    />
  );
}

/**
 * Today is Stoa's daily page. Signed-in readers get the faces they follow,
 * their own clips and desk, and their lists; signed-out readers get the part
 * everyone shares, so Today is a real, server-rendered, indexable page for
 * someone who has never heard of Stoa.
 *
 * The ETF streams first. The feed follows once its reads finish.
 */
export default function HomePage() {
  const dateLabel = todayDateLabel(getCycleWindow().dateIso);
  return (
    <div className="mx-auto w-full max-w-[var(--w-wide)]">
      <TodayShell>
        <article className="today-column min-w-0 flex-1 max-md:overflow-x-clip">
          <h1 className="sr-only">Today</h1>
          <div className="pt-2 md:pt-4">
            <Suspense fallback={<Bone className="h-64 w-full rounded-panel md:h-80" />}>
              <TodayEtfSlot dateLabel={dateLabel} />
            </Suspense>
          </div>
          <Suspense
            fallback={
              <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4" aria-busy aria-label="Loading Today">
                <Bone className="aspect-[3/4] rounded-panel" />
                <Bone className="aspect-[3/4] rounded-panel" />
                <Bone className="aspect-[3/4] rounded-panel" />
                <Bone className="aspect-[3/4] rounded-panel" />
              </div>
            }
          >
            <TodayPosts />
          </Suspense>
        </article>
      </TodayShell>
    </div>
  );
}
