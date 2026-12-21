export function usd(n: number, opts: { cents?: boolean } = {}) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: opts.cents ? 2 : 0,
    maximumFractionDigits: opts.cents ? 2 : 0,
  }).format(n);
}

export function price(n: number) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

export function pct(n: number | null, withSign = true) {
  if (n == null) return "-";
  const sign = withSign && n > 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}%`;
}

const LEGAL_SUFFIX =
  /[\s,]+(?:inc\.?|incorporated|corp\.?|corporation|co\.?|company|companies|ltd\.?|limited|plc|llc|l\.?p\.?|n\.?v\.?|s\.?a\.?|ag|se|asa|a\/s|holdings?|class [a-c]|common stock|ordinary shares|sponsored adr|adr|american depositary shares|& co\.?)\s*$/i;

/** Past this length a name is cut back word by word, keeping at least two words. */
const SHORT_NAME_MAX = 22;

/**
 * A company's name as Stoa shows it: no trailing dash, no legal suffix
 * ("Inc.", "Corporation", "Holdings", "Class A", "ADR"), no "(The)", and
 * long names cut back to their first words ("Taiwan Semiconductor
 * Manufacturing Company Limited" becomes "Taiwan Semiconductor"), so a name
 * never runs over the price or the controls beside it.
 */
export function companyName(name: string) {
  let out = name.replace(/\s*[-–—]\s*$/g, "").replace(/\s*\((?:the|class [a-c])\)\s*/gi, " ").trim();
  for (let i = 0; i < 4; i += 1) {
    const next = out.replace(LEGAL_SUFFIX, "").replace(/[\s,.]+$/, "").trim();
    if (next === out || next.length === 0) break;
    out = next;
  }
  const words = out.split(/\s+/);
  while (out.length > SHORT_NAME_MAX && words.length > 2) {
    words.pop();
    out = words.join(" ").replace(/[\s,&-]+$/, "");
  }
  return out || name;
}

export function compact(n: number) {
  return new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n);
}
