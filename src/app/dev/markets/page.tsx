import { PriceChart } from "@/components/markets/price-chart";
import { StockFundamentals, StockHeader, StockPeers, StockPublications } from "@/components/markets/stock-sections";
import type { TickerRow } from "@/lib/db/tickers";
import type { TodayItem } from "@/lib/today/types";
import type { Candle } from "@/lib/market/candle-types";

/**
 * Dev-only seeded stock page so the price chart and the blocks under it can be
 * reviewed without a market-data provider.
 */

const DAY = 86_400;
const NOW = Math.floor(Date.UTC(2026, 7, 16) / 1000);

const KENJI = { id: "kenji_mori", handle: "kenji_mori", displayName: "Kenji Mori", avatarUrl: null };
const HELEN = { id: "helen_cho", handle: "helen_cho", displayName: "Helen Cho", avatarUrl: null };

const PUBLICATIONS: TodayItem[] = [
  {
    reportId: "nvda-1", type: "video", ticker: "NVDA", direction: "long", contentBadge: ["Video", "Thesis"],
    headline: "Nvidia: power, not wafers, is gating the next leg",
    deck: "Packaging slots and substation queues are setting the delivery schedule.",
    author: KENJI, publishedAt: "2026-08-16T12:00:00Z", access: "free", price: null, saved: false,
    thumb: { thumbnailUrl: null, durationSeconds: 22 },
  },
  {
    reportId: "nvda-2", type: "research", ticker: "NVDA", direction: "long", contentBadge: ["Thesis"],
    headline: "Nvidia: the networking attach is the line the model skips",
    deck: "InfiniBand and Spectrum-X are compounding faster than compute, off a smaller base.",
    author: HELEN, publishedAt: "2026-08-14T12:00:00Z", access: "subscribers", price: null, saved: false, thumb: null,
  },
];

const peer = (symbol: string, name: string, last_price: number): TickerRow => ({
  symbol, name, sector: "Semiconductors", exchange: "NASDAQ", timezone: "America/New_York", status: "active",
  last_price, market_cap: null, cap_band: null, metrics_updated_at: null,
});
const PEERS = [peer("AMD", "Advanced Micro Devices", 162.4), peer("AVGO", "Broadcom", 214.8), peer("MU", "Micron", 178.4), peer("TSM", "Taiwan Semiconductor", 186.2)];

/** Deterministic walk; no Math.random so the page renders identically twice. */
function candles(): Candle[] {
  const out: Candle[] = [];
  let v = 190;
  for (let i = 260; i >= 0; i--) {
    const t = NOW - i * DAY;
    v += Math.sin(i / 11) * 2.4 + Math.cos(i / 29) * 1.7 + 0.08;
    const close = Math.round(v * 100) / 100;
    out.push({ time: t, open: close, high: close + 1.5, low: close - 1.5, close });
  }
  return out;
}

export default async function DevMarketsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const { range = "1Y" } = await searchParams;

  return (
    <article className="markets-page mx-auto w-full max-w-6xl px-5 py-10 sm:py-14">
      <StockHeader
        ticker="NVDA"
        name="NVIDIA"
        exchange="NASDAQ"
        currentPrice={225.16}
        changePercent={-0.1}
        marketCap={5.5e12}
        forwardPe={38.4}
        low52={164.07}
        high52={236.54}
      />

      <PriceChart ticker="NVDA" candles={candles()} range={range} />

      <StockPublications items={PUBLICATIONS} />
      <StockFundamentals peRatio={52.1} marketCap={5.5e12} revenue={1.3e11} profitMargin={0.55} eps={2.94} />
      <StockPeers peers={PEERS} coverage={{ AMD: 3, AVGO: 2, MU: 1, TSM: 0 }} />
    </article>
  );
}
