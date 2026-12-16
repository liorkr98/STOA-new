import { LandingPage } from "@/components/landing/landing-page";
import { buildTape } from "@/lib/markets/build-explore";
import type { LandingPayload } from "@/lib/landing/build-landing";

/**
 * Dev-only landing with fixture content: fictional analysts (initials, no
 * portraits), hatched poster instead of a video, invented headlines. The tape
 * is live (Yahoo, no key). Only ever reachable under /dev.
 */
const a = (name: string, handle: string, specialty: string) => ({ handle, displayName: name, avatarUrl: null, specialty });

const FACES = [
  a("Helen Cho", "helen_cho", "Semiconductors"),
  a("Kenji Mori", "kenji_mori", "Asia technology"),
  a("Marcus Webb", "marcus_webb", "Generalist"),
  a("Priya Raman", "priya_raman", "Payments"),
  a("Amira Hassan", "amira_hassan", "Healthcare"),
  a("Jonah Ellis", "jonah_ellis", "Energy"),
  a("Sara Cohen", "sara_cohen", "Israeli technology"),
  a("Gabriel Stern", "gabriel_stern", "Banks"),
  a("Daniel Okafor", "daniel_okafor", "Cloud"),
  a("Clara Voss", "clara_voss", "Software"),
  a("Nathan Adebayo", "nathan_adebayo", "Internet"),
  a("Leah Berg", "leah_berg", "Consumer"),
  a("Adam Rosen", "adam_rosen", "Defense"),
  a("Mira Solberg", "mira_solberg", "Grid equipment"),
  a("Omar Nasser", "omar_nasser", "Oil"),
  a("Freya Andersen", "freya_andersen", "Rates"),
  a("Ruth Levi", "ruth_levi", "Israeli financials"),
  a("Noa Shalev", "noa_shalev", "Israeli semiconductors"),
];

export default async function DevLandingPage() {
  const tape = await buildTape().catch(() => []);
  const data: LandingPayload = {
    activity: { publicationsToday: 37, analystsToday: 14, window: "today" },
    tape,
    issue: { issueNumber: 41, dateISO: "2026-08-18" },
    lead: {
      reportId: "x1",
      kicker: "SEMICONDUCTORS",
      headline: "Nvidia: power, not wafers, is gating the next leg",
      analyst: "Kenji Mori",
      ticker: "NVDA",
      direction: "long",
      embedUrl: null,
      playbackUrl: "/demo/clips/clip-01.mp4",
      thumbnailUrl: "/demo/clips/clip-01.jpg",
      analystId: "kenji_mori",
    },
    headlines: [
      { reportId: "x2", kicker: "INTERNET", headline: "Alphabet: search is holding up, and the capex line is the part I am underwriting", analyst: "Clara Voss", ticker: "GOOGL", direction: "long" },
      { reportId: "x3", kicker: "PAYMENTS", headline: "PayPal: branded checkout stopped shrinking, which is the only fact I needed", analyst: "Priya Raman", ticker: "PYPL", direction: "long" },
      { reportId: "x4", kicker: "AUTOS", headline: "Tesla: I am short the auto margin, not the energy contract", analyst: "Daniel Okafor", ticker: "TSLA", direction: "short" },
      { reportId: "x5", kicker: "INDUSTRIALS", headline: "Eaton: the transformer backlog is a decade, not a cycle", analyst: "Mira Solberg", ticker: "ETN", direction: "long" },
    ],
    faces: FACES,
  };
  return <LandingPage data={data} />;
}
