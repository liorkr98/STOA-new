import "server-only";

import { createClient } from "@/lib/supabase/server";
import { createPublicClient } from "@/lib/supabase/public";
import { createAdminClient } from "@/lib/supabase/admin";
import { cachedPage } from "@/lib/cache/page";
import { validateCards, type CardKind, type ValidatedCard } from "@/lib/feed/card-schema";
import type { FeedCard } from "@/lib/feed/types";

/**
 * Evidence cards (backend brief items 2 + 3).
 *
 * Two layers of protection, deliberately belt-and-braces:
 *   1. RLS on `publication_cards` (migration 0051) will not return a locked row
 *      to a reader without entitlement. That is the real enforcement.
 *   2. `toFeedCard` below rebuilds each card from the payload and, for a locked
 *      row, emits only the shell (kind + locked) with no payload fields. So even
 *      if a future read path bypasses RLS with a service-role client, the shape
 *      handed to the browser still carries no gated prose or numbers.
 *
 * The player renders a sealed card from the shell alone, which is why stripping
 * costs nothing visually.
 */

export interface PublicationCardRow {
  id: string;
  report_id: string;
  position: number;
  kind: CardKind;
  locked: boolean;
  payload: Record<string, unknown>;
}

const CARD_COLUMNS = "id, report_id, position, kind, locked, payload";

/**
 * Empty-but-valid payloads. A locked card must still satisfy the discriminated
 * union so the player can render its sealed state without special-casing.
 */
function emptyCard(id: string, kind: Exclude<CardKind, "unlock">): FeedCard {
  switch (kind) {
    case "thesis":
      return { kind, id, locked: true, title: "", body: "" };
    case "edge":
      return { kind, id, locked: true, street: [], mine: [] };
    case "path_to_target":
      return { kind, id, locked: true, steps: [], result: { text: "", ink: "plain" } };
    case "kill_switch":
      return { kind, id, locked: true, conditions: [] };
    case "catalyst_timeline":
      return { kind, id, locked: true, events: [] };
    case "checklist":
      return { kind, id, locked: true, rows: [] };
    case "figure":
      return { kind, id, locked: true, caption: "", imageUrl: null, source: "creator" };
    case "chart":
      return { kind, id, locked: true, ticker: "", caption: "" };
    case "steelman":
      return { kind, id, locked: true, objection: "", answer: "" };
  }
}

/**
 * Map a stored row to the player's card shape, stripping locked payloads.
 * `entitled` keeps a locked card's payload, and is only ever passed by a
 * caller that has already decided on the server that this reader may read the
 * publication (the report page's own entitlement check). RLS agrees: it only
 * returns a locked row to such a reader in the first place.
 */
export function toFeedCard(row: PublicationCardRow, { entitled = false }: { entitled?: boolean } = {}): FeedCard | null {
  // Compose stores its pinned CTA as an unlock row. The closing card a reader
  // sees is decided from the report's live terms (build-publications), never
  // from this row, so it is dropped here rather than rendered with a stale
  // or empty payload.
  if (row.kind === "unlock") return null;
  if (row.locked && !entitled) return emptyCard(row.id, row.kind);
  // Payload shape is validated on write; trust it here rather than re-parsing.
  // An entitled reader's locked card is open to them, so it is not drawn sealed.
  const card = { ...(row.payload as object), kind: row.kind, id: row.id, locked: row.locked && !entitled } as FeedCard;
  // Rows written before figure images were uploaded hold a blob: object URL
  // that resolves nowhere. Drop it so the card falls back to its placeholder
  // instead of handing an unfetchable src to the image loader.
  if (card.kind === "figure" && card.imageUrl && !/^https?:\/\//i.test(card.imageUrl)) {
    return { ...card, imageUrl: null };
  }
  return card;
}

/** Cards for many publications in one query, never one query per card. */
export async function listCardsForReports(
  reportIds: string[],
  { sessionless = false }: { sessionless?: boolean } = {},
): Promise<Map<string, FeedCard[]>> {
  const out = new Map<string, FeedCard[]>();
  if (reportIds.length === 0) return out;

  const supabase = sessionless ? createPublicClient() : await createClient();
  const { data, error } = await supabase
    .from("publication_cards")
    .select(CARD_COLUMNS)
    .in("report_id", reportIds)
    .order("position", { ascending: true });

  if (error || !data) return out;

  for (const row of data as PublicationCardRow[]) {
    const card = toFeedCard(row);
    if (!card) continue;
    const list = out.get(row.report_id) ?? [];
    list.push(card);
    out.set(row.report_id, list);
  }
  return out;
}

/**
 * One publication's deck for its own page. A reader who may not read gets the
 * open cards plus an empty sealed shell for each locked one, in deck order.
 * RLS hides locked rows from that reader entirely, so without the shells the
 * seal was never shown to the one reader it is for; the shells are read with
 * the service key and carry the kind and id only, never a payload field.
 */
export function reportCardsTag(reportId: string): string {
  return `report-cards:${reportId}`;
}

async function deckWithSeals(reportId: string): Promise<FeedCard[]> {
  const open = (await listCardsForReports([reportId], { sessionless: true })).get(reportId) ?? [];
  try {
    const { data } = await createAdminClient()
      .from("publication_cards")
      .select("id, kind, position, report:reports!inner(status)")
      .eq("report_id", reportId)
      .eq("locked", true)
      .eq("report.status", "published")
      .neq("kind", "unlock");
    const rows = (data as { id: string; kind: CardKind; position: number }[] | null) ?? [];
    if (rows.length === 0) return open;
    const { data: order } = await createAdminClient()
      .from("publication_cards")
      .select("id, position")
      .eq("report_id", reportId);
    const pos = new Map(((order as { id: string; position: number }[] | null) ?? []).map((r) => [r.id, r.position]));
    const shells = rows.map((r) => emptyCard(r.id, r.kind as Exclude<CardKind, "unlock">));
    return [...open, ...shells].sort((a, b) => (pos.get(a.id) ?? 0) - (pos.get(b.id) ?? 0));
  } catch {
    return open;
  }
}

/**
 * One publication's deck for its own page. An entitled reader (see
 * toFeedCard) gets the locked cards open: they used to arrive sealed for
 * everyone, so a subscriber, a buyer, the author and every reader of a free
 * piece met "Sealed · tap to unlock" with nothing to unlock.
 */
export async function listCardsForReport(
  reportId: string,
  { entitled = false }: { entitled?: boolean } = {},
): Promise<FeedCard[]> {
  if (!entitled) {
    return cachedPage(`cards-deck:${reportId}`, 20, () => deckWithSeals(reportId), [reportCardsTag(reportId)]);
  }
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("publication_cards")
    .select(CARD_COLUMNS)
    .eq("report_id", reportId)
    .order("position", { ascending: true });
  if (error || !data) return [];
  return (data as PublicationCardRow[])
    .map((row) => toFeedCard(row, { entitled: true }))
    .filter((c): c is FeedCard => c !== null);
}

/**
 * The author's own deck, for Compose. Deliberately not `listCardsForReport`:
 * that one strips the payload off every locked row, which is right for a
 * reader and wrong for the person who wrote it -- reopening a draft would show
 * the creator empty cards where their own gated words used to be. RLS already
 * lets an author read their locked rows (`can_read_report_body` passes on
 * `author_id = uid`), so the ownership check here is belt-and-braces and the
 * payload is returned intact.
 */
export async function listAuthorCards(
  reportId: string,
  authorId: string,
): Promise<{ id: string; kind: CardKind; locked: boolean; payload: Record<string, unknown> }[]> {
  const supabase = await createClient();

  const { data: report } = await supabase
    .from("reports")
    .select("author_id")
    .eq("id", reportId)
    .maybeSingle();
  if (!report || (report as { author_id: string }).author_id !== authorId) return [];

  const { data, error } = await supabase
    .from("publication_cards")
    .select(CARD_COLUMNS)
    .eq("report_id", reportId)
    .order("position", { ascending: true });
  if (error || !data) return [];

  return (data as PublicationCardRow[]).map((row) => ({
    id: row.id,
    kind: row.kind,
    locked: row.locked,
    payload: row.payload ?? {},
  }));
}

/**
 * Which of these publications have an evidence stack, for the content badge.
 * Presence only, so it stays one indexed query and never fetches payloads.
 *
 * `sessionless` reads with the cookie-free anon client. Callers must pass it
 * when there is no signed-in reader, because those call sites run inside a
 * cached page build: `cookies()` inside a cache scope throws (that crashed
 * signed-out /home), and a shared cache entry must not depend on one visitor's
 * session anyway. With no session the two clients see the same rows under the
 * `publication_cards_read` policy, so the badge is unchanged.
 */
export async function reportIdsWithCards(
  reportIds: string[],
  { sessionless = false }: { sessionless?: boolean } = {},
): Promise<Set<string>> {
  if (reportIds.length === 0) return new Set();

  const load = async (anon: boolean) => {
    const supabase = anon ? createPublicClient() : await createClient();
    const { data } = await supabase
      .from("publication_cards")
      .select("report_id")
      .in("report_id", reportIds)
      .neq("kind", "unlock");
    return [...new Set(((data as { report_id: string }[] | null) ?? []).map((row) => row.report_id))];
  };

  if (!sessionless) return new Set(await load(false));
  const ids = await cachedPage(`cards-present:${[...reportIds].sort().join(",")}`, 20, () => load(true));
  return new Set(ids);
}

/** A stack reduced to what a reader would actually see a difference in. */
function cardFingerprint(
  cards: { kind: string; locked: boolean; payload: unknown }[],
): string {
  return JSON.stringify(cards.map((c) => [c.kind, c.locked, stableJson(c.payload)]));
}

/**
 * Object keys in a stable order at every depth. Postgres stores jsonb with
 * its own key order, so a payload read back differs from the one the client
 * sent by key order alone; comparing the two raw would report a change on a
 * save that changed nothing, and the publication would carry an EDITED
 * marker naming the cards.
 */
function stableJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableJson);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((k) => [k, stableJson((value as Record<string, unknown>)[k])]),
    );
  }
  return value;
}

/**
 * Positions are parked out of the way of the final ones for the first write
 * of a save, so two cards swapping places never trip the (report_id,
 * position) uniqueness on the way through.
 */
const PARKED_POSITION_OFFSET = 10_000;

/**
 * Save a publication's card stack. Author-only via RLS. Payloads are
 * validated against their `kind` before the write, which is what makes the
 * read path safe to trust.
 *
 * A card keeps its row. The stack used to be saved by deleting every row and
 * inserting the deck again, so each save minted new keys and every placement
 * (a card in the thesis, a card on the timeline, both of which store only the
 * id) pointed at a dead one the next time the draft opened. Now a card that
 * arrives with an id it already holds on this publication is updated in
 * place, a card without one is inserted, and only the rows that are no longer
 * in the deck are deleted. An id the client sends that is not one of this
 * publication's rows is ignored and the card inserted fresh, so the key a
 * caller can keep is only ever their own.
 *
 * This is no longer pre-publish only: the deck of a live publication can be
 * edited, and `changed` reports whether it actually moved so the caller can
 * disclose a real change and stay quiet about a no-op save.
 */
export async function replaceCards(
  reportId: string,
  input: unknown,
): Promise<{ ok: boolean; error?: string; changed?: boolean }> {
  let cards: ValidatedCard[];
  try {
    cards = validateCards(input);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "invalid cards" };
  }

  const supabase = await createClient();

  // Read before writing: for the fingerprint, and for the set of ids a card
  // is allowed to keep.
  const { data: existing } = await supabase
    .from("publication_cards")
    .select("id, kind, locked, payload")
    .eq("report_id", reportId)
    .order("position", { ascending: true });
  const existingRows =
    (existing as { id: string; kind: string; locked: boolean; payload: unknown }[] | null) ?? [];
  const before = cardFingerprint(existingRows);
  const after = cardFingerprint(cards);
  const changed = before !== after;

  const ownIds = new Set(existingRows.map((r) => r.id.toLowerCase()));
  const keeping = new Set<string>();
  const rows = cards.map((c, i) => {
    // An id is honoured once: the first card to claim it keeps it, so a deck
    // that somehow names one row twice cannot collapse into one row.
    const id = c.id && ownIds.has(c.id) && !keeping.has(c.id) ? c.id : null;
    if (id) keeping.add(id);
    return {
      ...(id ? { id } : {}),
      report_id: reportId,
      position: i,
      kind: c.kind,
      locked: c.locked,
      payload: c.payload,
    };
  });

  // Rows the deck no longer holds go first, so their positions are free.
  const stale = existingRows.map((r) => r.id).filter((id) => !keeping.has(id.toLowerCase()));
  if (stale.length > 0) {
    const { error: delError } = await supabase
      .from("publication_cards")
      .delete()
      .eq("report_id", reportId)
      .in("id", stale);
    if (delError) return { ok: false, error: delError.message };
  }

  if (rows.length === 0) return { ok: true, changed };

  // Two passes over the positions: park, then place. The kept rows may have
  // moved relative to one another, and a single pass would collide with
  // positions they are about to vacate.
  const parked = rows.map((r) => ({ ...r, position: r.position + PARKED_POSITION_OFFSET }));
  const { data: written, error: parkError } = await supabase
    .from("publication_cards")
    .upsert(parked, { onConflict: "id" })
    .select("id, position");
  if (parkError) return { ok: false, error: parkError.message };

  // The freshly inserted rows now have keys of their own. The parked position
  // says which card each written row is, so the second pass names every row
  // by key and is a pure update of positions, in one round trip.
  const placed = ((written as { id: string; position: number }[] | null) ?? []).flatMap((w) => {
    const row = rows[w.position - PARKED_POSITION_OFFSET];
    return row ? [{ ...row, id: w.id }] : [];
  });
  if (placed.length !== rows.length) {
    return { ok: false, error: "The cards were parked but not all came back; nothing was moved." };
  }
  const { error: placeError } = await supabase
    .from("publication_cards")
    .upsert(placed, { onConflict: "id" });
  if (placeError) return { ok: false, error: placeError.message };
  return { ok: true, changed };
}
