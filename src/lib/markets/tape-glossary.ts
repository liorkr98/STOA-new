/**
 * One plain sentence per tape instrument: what the number measures, for a
 * reader meeting it for the first time. Shown when the reader points at the
 * item on the Markets tape. Education only: never a view on where it goes.
 */
export const TAPE_GLOSSARY: Record<string, { name: string; plain: string }> = {
  "^GSPC": { name: "the S&P 500", plain: "Five hundred of the largest US companies in one number. When people say \"the market\", they usually mean this." },
  "^IXIC": { name: "the Nasdaq", plain: "An index of the companies listed on the Nasdaq exchange. It leans heavily on technology, so it often moves more than the S&P 500." },
  "^DJI": { name: "the Dow", plain: "Thirty large US companies, weighted by share price rather than size. The oldest index still quoted every day." },
  "^RUT": { name: "the Russell 2000", plain: "Two thousand smaller US companies. It is the usual read on how businesses outside the giants are doing." },
  "TA35.TA": { name: "the TA-35", plain: "The 35 largest companies on the Tel Aviv Stock Exchange." },
  "^VIX": { name: "the VIX", plain: "How much movement options traders expect in the S&P 500 over the next 30 days. Higher means a bigger expected swing, in either direction." },
  USOIL: { name: "WTI crude", plain: "The US benchmark price for one barrel of oil." },
  UKOIL: { name: "Brent crude", plain: "The benchmark price for a barrel of oil shipped by sea, which is what most of the world pays." },
  XAUUSD: { name: "gold", plain: "The price of one ounce of gold. It is often bought as a store of value when people worry about currencies or risk." },
  US10Y: { name: "the 10-year Treasury", plain: "The interest rate the US government pays to borrow for ten years. It sets the tone for mortgages and for how stocks are valued." },
  US30Y: { name: "the 30-year Treasury", plain: "The rate the US government pays to borrow for thirty years, the longest common loan it takes." },
  BTCUSD: { name: "bitcoin", plain: "The price of one bitcoin in US dollars. It now tends to trade with other risky assets rather than as a currency." },
};
