/**
 * Where each publication's video is playing right now, in seconds into its
 * playing window, for the page's cart taps: a tap on the report page records
 * the moment of its video, as a tap in the Feed does. Browser memory only;
 * nothing is stored or sent.
 */
const playheads = new Map<string, number>();

export function setPlayhead(publicationId: string, seconds: number): void {
  if (Number.isFinite(seconds) && seconds >= 0) playheads.set(publicationId, seconds);
}

/** The second its video is at, or null when it has not played on this page. */
export function getPlayhead(publicationId: string): number | null {
  const s = playheads.get(publicationId);
  return s == null ? null : Math.round(s);
}
