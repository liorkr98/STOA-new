/**
 * The fixed showcase list. While Stoa is young, real stances cannot fill a
 * basket on their own, so this list tops them up. It is a stand-in for
 * creators' stances, not a record of anyone's opinion: its votes carry no
 * creator and no publication, and the pages never name a person for them.
 *
 * It switches off by itself once real stances alone qualify enough stocks.
 */
import type { EtfVote } from "@/lib/stoa-etf/method";

/** Real stances alone must qualify this many stocks before the list goes. */
export const SHOWCASE_UNTIL_ELIGIBLE = 20;

/** Stand-in backing: how many long and short stances each stock gets. */
const BACKING: { ticker: string; long: number; short: number }[] = [
  { ticker: "NVDA", long: 9, short: 1 },
  { ticker: "MSFT", long: 8, short: 0 },
  { ticker: "AMZN", long: 7, short: 1 },
  { ticker: "META", long: 7, short: 1 },
  { ticker: "GOOGL", long: 6, short: 0 },
  { ticker: "AVGO", long: 6, short: 1 },
  { ticker: "TSLA", long: 7, short: 3 },
  { ticker: "AMD", long: 5, short: 1 },
  { ticker: "NFLX", long: 5, short: 1 },
  { ticker: "LLY", long: 5, short: 0 },
  { ticker: "PLTR", long: 6, short: 2 },
  { ticker: "AAPL", long: 5, short: 2 },
  { ticker: "JPM", long: 4, short: 0 },
  { ticker: "V", long: 4, short: 0 },
  { ticker: "MA", long: 4, short: 1 },
  { ticker: "COST", long: 4, short: 1 },
  { ticker: "ORCL", long: 4, short: 1 },
  { ticker: "CRM", long: 3, short: 0 },
  { ticker: "UNH", long: 4, short: 1 },
  { ticker: "XOM", long: 3, short: 0 },
  { ticker: "HD", long: 3, short: 0 },
  { ticker: "BRK-B", long: 3, short: 0 },
];

/** Every showcase stance is dated this many days before the rebalance it feeds. */
const AGE_DAYS = 10;

export function showcaseTickers(): string[] {
  return BACKING.map((b) => b.ticker);
}

/** The showcase votes for one rebalance. */
export function showcaseVotes(asOf: Date): EtfVote[] {
  const publishedAt = new Date(asOf.getTime() - AGE_DAYS * 86_400_000).toISOString();
  const votes: EtfVote[] = [];
  for (const b of BACKING) {
    for (let i = 0; i < b.long + b.short; i++) {
      votes.push({
        ticker: b.ticker,
        creatorId: `showcase:${b.ticker}:${i}`,
        direction: i < b.long ? "long" : "short",
        publishedAt,
        reportId: null,
        showcase: true,
      });
    }
  }
  return votes;
}
