/** A community address from its name: lowercase words joined by hyphens, as the table's check wants. */
export function slugFromName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$/;

/** Creator tags: trimmed, de-duplicated, at most 5, at most 24 characters each. */
export function cleanTags(raw: string[]): string[] {
  const out: string[] = [];
  for (const t of raw) {
    const tag = t.trim().replace(/\s+/g, " ").slice(0, 24);
    if (tag && !out.some((o) => o.toLowerCase() === tag.toLowerCase())) out.push(tag);
  }
  return out.slice(0, 5);
}

/** Addresses that are pages of their own under /communities. */
export const RESERVED_SLUGS = new Set(["new"]);
