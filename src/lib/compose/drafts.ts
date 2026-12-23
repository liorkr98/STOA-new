/**
 * What a draft looks like from the type picker: its type, its headline, when
 * it was last touched, and how far along its spine it is.
 *
 * Progress is derived from what is stored, never recorded, so it cannot
 * drift. Every type walks the same two-step spine (the content with its
 * headline, then the tags) and a draft opens at the first one it has not
 * finished.
 */

import { isTiptapDoc, parseTiptapDoc, tiptapPlainText } from "@/lib/editor/tiptap/serialize";
import { publicationTypeDef, publicationTypeFrom, type PublicationType } from "@/lib/compose/modes";
import type { ContentType, Direction } from "@/lib/types";

/** The columns the picker needs. `body` is the stored report body, if any. */
export interface DraftRow {
  id: string;
  type: ContentType;
  title: string | null;
  summary: string | null;
  body: string | null;
  ticker: string | null;
  primary_tag: string | null;
  created_at: string;
  updated_at?: string | null;
  stance?: Direction | null;
  /** A Call's timeframe; absent until migration 0074. */
  call_timeframe?: string | null;
}

/** The spine's first step, by type. */
export type ContentStepKey = "video" | "brief" | "thesis" | "stance";

export function contentStepFor(type: PublicationType): ContentStepKey {
  switch (type) {
    case "video":
      return "video";
    case "brief":
      return "brief";
    case "thesis":
      return "thesis";
    case "call":
      return "stance";
  }
}

export interface SpineFacts {
  hasContent: boolean;
  hasTitle: boolean;
  hasTags: boolean;
}

/**
 * Steps done, in spine order, and the first one still open.
 *
 * The headline is part of the first step, so that step is done only with
 * the content and the line both. `resumeAt` counts 0 content, 1 tags, 2
 * when every step is done.
 */
export function spineProgress(f: SpineFacts): {
  done: number;
  total: number;
  /** The index of the first unfinished step, or the spine's length when every step is done. */
  resumeAt: number;
} {
  const first = f.hasContent && f.hasTitle;
  const done = Number(first) + Number(f.hasTags);
  // The spine is the content alone; the tags are chosen on the publish
  // screen, so a draft with its content in resumes there. Progress still
  // counts the tags, the one other thing publish needs.
  const resumeAt = first ? 1 : 0;
  return { done, total: 2, resumeAt };
}

/** Whether a stored body holds any words. */
export function bodyHasWords(body: string | null | undefined): boolean {
  if (!body) return false;
  if (isTiptapDoc(body)) return tiptapPlainText(parseTiptapDoc(body)).trim().length > 0;
  return body.trim().length > 0;
}

/**
 * What a draft row holds, by its type's own rule for "content".
 *
 * A video draft never holds its clip between sessions: the file is held in
 * the tab until publish, because a clip row can only hang off a locked
 * report. So a reopened video draft always starts at the video step, and
 * that is said rather than hidden.
 */
export function draftFacts(row: DraftRow): SpineFacts & { type: PublicationType } {
  const type = publicationTypeFrom(row.type, row.call_timeframe);
  let hasContent = false;
  switch (type) {
    case "video":
      hasContent = false;
      break;
    case "brief":
      hasContent = Boolean(row.summary?.trim());
      break;
    case "thesis":
      hasContent = bodyHasWords(row.body);
      break;
    case "call":
      hasContent = Boolean(row.ticker && row.stance && row.call_timeframe);
      break;
  }
  return {
    type,
    hasContent,
    hasTitle: Boolean(row.title?.trim()),
    hasTags: Boolean(row.primary_tag),
  };
}

export interface DraftSummary {
  id: string;
  type: PublicationType;
  typeLabel: string;
  /** The headline, or a placeholder naming the type. */
  title: string;
  untitled: boolean;
  /** "PLAB", the ticker, when the draft has one. */
  ticker: string | null;
  /** One mono line: where it is along the spine, in the creator's terms. */
  where: string;
  /** What is left, in the creator's terms ("No tags", "Ready to publish"). */
  next: string;
  done: number;
  total: number;
  /** 0 to 100. */
  percent: number;
  /** ISO time it was last saved. */
  touchedAt: string;
  href: string;
}

function whereLine(type: PublicationType, f: SpineFacts): string {
  const p = spineProgress(f);
  if (p.resumeAt === 1) return f.hasTags ? "Ready to publish" : "No tags";
  if (type === "video") return "Needs the clip again";
  if (f.hasContent) return "No headline";
  if (type === "thesis") return "Report not started";
  return "Nothing written yet";
}

export function summarizeDraft(row: DraftRow): DraftSummary {
  const facts = draftFacts(row);
  const p = spineProgress(facts);
  const def = publicationTypeDef(facts.type);
  const title = row.title?.trim() || "";
  return {
    id: row.id,
    type: facts.type,
    typeLabel: def.label.toUpperCase(),
    title: title || `Untitled ${def.label.toLowerCase()}`,
    untitled: !title,
    ticker: row.ticker?.trim() ? row.ticker.trim().toUpperCase() : null,
    where: `Spine ${Math.min(p.resumeAt + 1, p.total)} of ${p.total} · ${whereLine(facts.type, facts)}`,
    next: whereLine(facts.type, facts),
    done: p.done,
    total: p.total,
    percent: Math.round((p.done / p.total) * 100),
    touchedAt: row.updated_at ?? row.created_at,
    href: `/studio/compose?id=${row.id}`,
  };
}
