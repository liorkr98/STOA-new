import { cn } from "@/lib/design/cn";

/** A quiet block in the page shape. No gloss, no sweep. */
export function Bone({ className }: { className?: string }) {
  return <div aria-hidden className={cn("skel rounded-inner bg-surface-2", className)} />;
}

export function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[var(--w-standard)] py-10" aria-busy aria-label="Loading">
      <Bone className="h-8 w-40" />
      <Bone className="mt-6 h-4 w-full max-w-md" />
      <Bone className="mt-3 h-4 w-2/3 max-w-sm" />
      <Bone className="mt-8 h-48 w-full rounded-panel" />
    </div>
  );
}

export function FeedRouteSkeleton() {
  return (
    <div className="breakout-main breakout-under-tabs h-full min-h-0" aria-busy aria-label="Loading the feed">
      <div className="flex h-full w-full items-center justify-center">
        <div className="relative h-full w-full bg-[var(--ink)] md:aspect-[9/16] md:h-auto md:max-h-full md:w-[420px] md:rounded-panel">
          <div className="absolute left-4 top-[4.5rem] h-3 w-36 rounded-inner bg-white/15" />
          <div className="absolute bottom-32 left-4 right-20 h-7 rounded-inner bg-white/15" />
          <div className="absolute bottom-16 left-4 h-10 w-10 rounded-avatar bg-white/15" />
          <div className="absolute bottom-[1.35rem] left-16 h-3 w-28 rounded-inner bg-white/15" />
        </div>
      </div>
    </div>
  );
}

export function TodayRouteSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[var(--w-wide)]" aria-busy aria-label="Loading Today">
      <Bone className="mt-2 h-10 w-36" />
      <Bone className="mt-4 h-4 w-56" />
      <Bone className="mt-8 h-64 w-full rounded-panel md:h-80" />
      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Bone className="aspect-[3/4] rounded-panel" />
        <Bone className="aspect-[3/4] rounded-panel" />
        <Bone className="aspect-[3/4] rounded-panel" />
        <Bone className="aspect-[3/4] rounded-panel" />
      </div>
    </div>
  );
}

export function ExploreRouteSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[var(--w-wide)]" aria-busy aria-label="Loading Explore">
      <Bone className="h-8 w-32" />
      <Bone className="mt-3 h-4 w-48" />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <Bone key={i} className="aspect-[3/4] rounded-panel" />
        ))}
      </div>
    </div>
  );
}

export function MarketsRouteSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[var(--w-wide)] py-10" aria-busy aria-label="Loading Markets">
      <Bone className="h-10 w-40" />
      <Bone className="mt-3 h-4 w-52" />
      <Bone className="mt-8 h-12 w-full rounded-field" />
      <Bone className="mt-8 h-10 w-full" />
      <Bone className="mt-6 h-24 w-full rounded-panel" />
      <Bone className="mt-4 h-24 w-full rounded-panel" />
    </div>
  );
}

export function ProfileRouteSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[var(--w-standard)] py-8" aria-busy aria-label="Loading profile">
      <div className="flex items-center gap-4">
        <Bone className="h-16 w-16 rounded-avatar" />
        <div className="min-w-0 flex-1">
          <Bone className="h-6 w-40" />
          <Bone className="mt-2 h-4 w-28" />
        </div>
      </div>
      <Bone className="mt-6 h-4 w-full max-w-lg" />
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Bone className="aspect-[3/4] rounded-panel" />
        <Bone className="aspect-[3/4] rounded-panel" />
        <Bone className="aspect-[3/4] rounded-panel" />
      </div>
    </div>
  );
}

export function ReportRouteSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[var(--w-reading)] py-8" aria-busy aria-label="Loading publication">
      <Bone className="h-4 w-28" />
      <Bone className="mt-4 h-10 w-full max-w-xl" />
      <Bone className="mt-3 h-4 w-48" />
      <Bone className="mt-8 aspect-video w-full rounded-panel" />
      <Bone className="mt-6 h-4 w-full" />
      <Bone className="mt-3 h-4 w-full" />
      <Bone className="mt-3 h-4 w-4/5" />
    </div>
  );
}
