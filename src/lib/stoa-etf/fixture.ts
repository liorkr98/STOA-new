import type { StoaEtf, StoaEtfPoint } from "@/lib/stoa-etf/types";

/**
 * A fictional Stoa ETF for the /dev fixture: made-up creators with no photos
 * and a made-up path, so every part of the band and the page can be reviewed
 * without prices or a database. `showcase` switches the creators off.
 */
export function fixtureStoaEtf({ showcase = false }: { showcase?: boolean } = {}): StoaEtf {
  const now = Date.parse("2026-12-16T20:30:00Z") / 1000;
  const open = Date.parse("2026-12-16T14:30:00Z") / 1000;
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;

  const intraday: StoaEtfPoint[] = [{ time: open - 300, value: 103.45 }];
  for (let t = open, v = 103.45; t <= now; t += 300) {
    v += 0.012 + rnd() * 0.09;
    intraday.push({ time: t, value: v });
  }

  const history: StoaEtfPoint[] = [];
  for (let d = 0, v = 100; d <= 55; d++) {
    v *= 1 + 0.0009 + rnd() * 0.014;
    history.push({ time: Date.parse("2026-10-01T21:00:00Z") / 1000 + d * 86_400 * (76 / 55), value: v });
  }

  const h = (ticker: string, name: string, weight: number, dayPct: number) => ({
    ticker,
    name,
    weight,
    dayPct,
    points: (104.32 * weight * dayPct) / 100,
    benchmark: false,
  });
  const holdings = [
    h("NVDA", "NVIDIA", 0.05, 3.1),
    h("MSFT", "Microsoft", 0.05, 1.2),
    h("PLTR", "Palantir", 0.05, 4.6),
    h("AMZN", "Amazon", 0.05, 0.4),
    h("META", "Meta Platforms", 0.05, 0.2),
    h("TSLA", "Tesla", 0.05, -1.9),
    h("GOOGL", "Alphabet", 0.048, -0.3),
    h("AMD", "Advanced Micro Devices", 0.046, 0.9),
    h("AAPL", "Apple", 0.039, 0.1),
    h("LLY", "Eli Lilly", 0.039, -0.6),
    { ticker: "SPY", name: "S&P 500 fund", weight: 0.578, dayPct: 0.5, points: 0.3, benchmark: true },
  ];
  const person = (handle: string, name: string) => ({ handle, name, avatarUrl: null });

  return {
    asOf: new Date(now * 1000).toISOString(),
    startDate: "2026-10-01T00:00:00.000Z",
    level: 104.32,
    previousClose: 103.45,
    change: 0.87,
    changePct: 0.84,
    sinceStartPct: 4.32,
    showcase,
    lastRebalance: "2026-12-01T00:00:00.000Z",
    nextRebalance: "2027-01-01T00:00:00.000Z",
    holdings,
    stockCount: 10,
    movers: [
      { ticker: "PLTR", name: "Palantir", dayPct: 4.6, points: 0.24 },
      { ticker: "NVDA", name: "NVIDIA", dayPct: 3.1, points: 0.16 },
      { ticker: "TSLA", name: "Tesla", dayPct: -1.9, points: -0.1 },
      { ticker: "MSFT", name: "Microsoft", dayPct: 1.2, points: 0.06 },
    ],
    moverStances: showcase
      ? []
      : [
          { ticker: "PLTR", direction: "long", reportId: "fixture-1", title: "Palantir's government moat", creator: person("dana", "Dana Levi") },
          { ticker: "NVDA", direction: "long", reportId: "fixture-2", title: "Why Nvidia still has room", creator: person("omer", "Omer Katz") },
          { ticker: "TSLA", direction: "long", reportId: "fixture-3", title: "Tesla after deliveries", creator: person("noa", "Noa Stein") },
        ],
    creators: showcase
      ? []
      : [
          { ...person("dana", "Dana Levi"), stances: [{ ticker: "PLTR", direction: "long" }, { ticker: "MSFT", direction: "long" }] },
          { ...person("omer", "Omer Katz"), stances: [{ ticker: "NVDA", direction: "long" }, { ticker: "AMD", direction: "long" }] },
          { ...person("noa", "Noa Stein"), stances: [{ ticker: "TSLA", direction: "long" }, { ticker: "AAPL", direction: "short" }] },
          { ...person("yoni", "Yoni Ben-David"), stances: [{ ticker: "META", direction: "long" }] },
        ],
    creatorsCounted: showcase ? 0 : 4,
    intraday,
    history,
  };
}
