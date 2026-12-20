import { getMarketNews } from "@/lib/market/yahoo-news";
import { TodayNews } from "@/components/today/today-news";
import { NewsBlock } from "@/components/today/today-blocks";

/**
 * Wire headlines, streamed so Yahoo search never blocks first byte. Today
 * draws them as a block inside its feed; Markets keeps its band form.
 */
export async function TodayNewsSlot({ limit = 10, variant = "band" }: { limit?: number; variant?: "band" | "today" }) {
  const items = await getMarketNews(limit);
  return variant === "today" ? <NewsBlock items={items} /> : <TodayNews items={items} />;
}
