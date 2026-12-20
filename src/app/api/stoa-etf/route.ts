import { NextResponse } from "next/server";
import { getStoaEtfSummary } from "@/lib/stoa-etf/build";

export const dynamic = "force-dynamic";

/** The Stoa ETF's level and today's move, for the nav. Shared by every reader. */
export async function GET() {
  const summary = await getStoaEtfSummary();
  return NextResponse.json(summary, {
    headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" },
  });
}
