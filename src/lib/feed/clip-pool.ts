import "server-only";

import { cachedPage } from "@/lib/cache/page";
import { clipsToPublications } from "@/lib/feed/build-publications";
import { listVideoClipCards } from "@/lib/db/video-clips";
import type { VideoClipCard } from "@/lib/db/video-clips";
import type { FeedPublication } from "@/lib/feed/types";

export interface ClipPublicationPool {
  clips: VideoClipCard[];
  publications: FeedPublication[];
}

/** Public clip cards and their sessionless publications, shared by Feed and Explore. */
export async function loadClipPublicationPool(limit: number): Promise<ClipPublicationPool> {
  return cachedPage(`clip-pub-pool:v1:${limit}`, 20, async () => {
    const clips = await listVideoClipCards(limit);
    const publications = await clipsToPublications(clips, undefined, Date.now(), true);
    return { clips, publications };
  });
}
