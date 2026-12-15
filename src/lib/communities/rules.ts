/**
 * Stoa's own rules. Every community shows these first, before the creator's
 * own rules, and nobody joins without accepting both.
 */
export interface CommunityRule {
  title: string;
  body: string;
}

export const STOA_RULES: readonly CommunityRule[] = [
  {
    title: "No personal financial advice",
    body: "Share what you think and why. Never tell someone what they should buy or sell with their money.",
  },
  {
    title: "No pumping",
    body: "No coordinated buying, price promises or pressure to get in before something moves.",
  },
  {
    title: "Say when you are paid",
    body: "If anyone pays you or gives you anything to talk about a stock, say so in the message.",
  },
  {
    title: "Respect people",
    body: "Disagree with ideas, not people. No harassment, hate or personal attacks.",
  },
];
