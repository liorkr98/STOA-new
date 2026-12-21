/** What the chat needs to show a person beside a message. */
export interface ChatAuthor {
  id: string;
  name: string;
  handle: string | null;
  avatarUrl: string | null;
}

export const TICKER_PATTERN = /^[A-Z0-9.=^-]{1,12}$/;

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** A Stoa post link (or a bare id) to the publication id it names. */
export function publicationIdFrom(input: string): string | null {
  const m = UUID.exec(input.trim());
  return m ? m[0].toLowerCase() : null;
}

/** Whether a mute is still running. */
export function isMuted(mutedUntil: string | null | undefined): boolean {
  return Boolean(mutedUntil && Date.parse(mutedUntil) > Date.now());
}
