/**
 * Who can open a Boardroom: 100 followers on Stoa. A Stoa admin opens without
 * them, as a founding Boardroom (migration 0073). Boardrooms have no size
 * ladder: posts, replies, questions and live nights are there from day one.
 */
export const OPEN_MIN_FOLLOWERS = 100;

export function canOpenCommunity(stoaFollowers: number, isAdmin = false): boolean {
  return isAdmin || stoaFollowers >= OPEN_MIN_FOLLOWERS;
}
