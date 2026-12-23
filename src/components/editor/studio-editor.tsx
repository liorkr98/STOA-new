"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { useRouter } from "next/navigation";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import { FloppyDisk, SquaresFour } from "@phosphor-icons/react";
import { toast } from "sonner";
import { cn } from "@/lib/design/cn";
import { Button } from "@/components/ui/button";
import { publishReport, saveDraft, updatePublishedReport } from "@/app/actions/reports";
import { uploadComposeClip } from "@/lib/video/upload-clip";
import { documentPlainText, parseDocument } from "@/lib/editor/document";
import {
  emptyTiptapDoc,
  isTiptapDoc,
  parseTiptapDoc,
  tiptapPlainText,
} from "@/lib/editor/tiptap/serialize";
import type { AccessType, Direction, Report } from "@/lib/types";
import type { Plan } from "@/lib/db/plans";
import { TiptapEditor } from "@/components/editor/tiptap/tiptap-editor";
import { captureChartScreenshots } from "@/lib/editor/tiptap/nodes/chart-capture";
import {
  PublishPanel,
  PublishButton,
  StancePanel,
  disclosuresAnswered,
  type DisclosureState,
} from "@/components/editor/publish-panel";
import { AskPanel } from "@/components/editor/tiptap/ask-panel";
import type { FactCheckResult } from "@/lib/ai/fact-check";
import { VisualizeSelectionMenu } from "@/components/editor/tiptap/visualize-selection-menu";
import { setEditorReportTicker } from "@/lib/editor/tiptap/editor-context";
import {
  ReportTemplatePicker,
  ReportTemplateStrip,
} from "@/components/editor/tiptap/report-template-picker";
import {
  applyReportTemplateToEditor,
  fetchTemplatePeers,
  isDocMostlyEmpty,
} from "@/lib/editor/tiptap/apply-report-template";
import { getTiptapTemplate } from "@/lib/editor/tiptap/templates";
import { VideoRung } from "@/components/compose/video-rung";
import { SaveStatus } from "@/components/compose/save-status";
import { LeaveDialog } from "@/components/compose/leave-dialog";
import { goToLeaveHref, leaveHrefFromAnchor } from "@/lib/nav/back";
import { TagPicker, EMPTY_TAGS, type TagSelection } from "@/components/compose/tag-picker";
import { UNIVERSE } from "@/lib/universe";
import { CardTray } from "@/components/compose/card-tray";
import { CardLibrary } from "@/components/compose/card-library";
import { CardsScreen } from "@/components/compose/cards-screen";
import { ItsLive } from "@/components/compose/its-live";
import { CardEditorDialog } from "@/components/compose/card-editor";
import {
  AiAssistant,
  ASSISTANT_ACTIONS,
  type AssistantAction,
} from "@/components/compose/ai-assistant";
import {
  ComposeRail,
  ComposeRailDrawer,
  RailOpenButton,
} from "@/components/compose/compose-rail";
import { ComposeHeader } from "@/components/compose/compose-header";
import { TodayPreview, type PreviewAuthor } from "@/components/compose/today-preview";
import { callHeadline, callTimeframeLabel, isCallTimeframe, type CallTimeframe } from "@/lib/compose/call";
import { Band } from "@/components/ui/band";
import { FeaturesMenu, type FeatureRow } from "@/components/compose/features-menu";
import { PromotePanel } from "@/components/compose/promote-panel";
import { railFor } from "@/lib/compose/rail";
import {
  blankCard,
  cardIsEmpty,
  cardName,
  moveCard,
  orderedDeck,
  toStoredCards,
  type CardUsage,
  type DraftCard,
} from "@/lib/compose/cards";
import { setComposeDeck } from "@/lib/compose/card-store";
import {
  emptyEdit,
  fromStoredVideoEdit,
  toStoredVideoEdit,
  type VideoEdit,
} from "@/lib/compose/overlays";
import { useFrameHeight } from "@/components/layout/scroll-frame";
import { useSymbolLookup } from "@/lib/market/use-symbol-lookup";
import { saveCards } from "@/app/actions/cards";
import { isCardDrag, readCardDrag } from "@/lib/compose/drag";
import type { CardKind } from "@/lib/feed/card-schema";
import type { PromoteState } from "@/lib/compose/promote";
import { EMPTY_PROMOTE } from "@/lib/compose/promote";
import { CompanionPicker } from "@/components/compose/companion-picker";
import { PublishPreviewDialog } from "@/components/compose/publish-preview";
import { FactCheckerPanel } from "@/components/editor/fact-checker-panel";
import {
  advanceFor,
  featuresFor,
  roleOf,
  spineFor,
  stepDef,
  stepState,
  type AdvanceInput,
  type StepFacts,
  type StepKey,
} from "@/lib/compose/steps";
import { spineProgress } from "@/lib/compose/drafts";
import { StepFrame, StepNav } from "@/components/compose/step-nav";
import { DevCrash, StepErrorBoundary } from "@/components/compose/step-boundary";
import {
  BRIEF_MAX_CHARS,
  clipPlayableSeconds,
  contentTypeFor,
  feedPreviewSecondsForClip,
  publicationTypeDef,
  publicationTypeFrom,
  type PublicationType,
} from "@/lib/compose/modes";

/**
 * Bring an existing draft into the Tiptap editor. New drafts are already
 * Tiptap JSON; legacy block-JSON and plain-text drafts are migrated to
 * paragraphs so the author never loses their words on the format switch.
 */
function initialTiptap(body: string | null | undefined): JSONContent {
  if (isTiptapDoc(body)) return parseTiptapDoc(body);
  let text = "";
  if (body && body.trimStart().startsWith("{")) {
    try {
      text = documentPlainText(parseDocument(body));
    } catch {
      text = "";
    }
  } else {
    text = body ?? "";
  }
  if (!text.trim()) return emptyTiptapDoc();
  const paras = text
    .split(/\n{2,}/)
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => ({ type: "paragraph", content: [{ type: "text", text: t }] }));
  return { type: "doc", content: paras.length ? paras : [{ type: "paragraph" }] };
}

/** Every card placed in the research body, by id. */
function collectCardIds(doc: JSONContent | null | undefined): Set<string> {
  const out = new Set<string>();
  const walk = (n: JSONContent | undefined) => {
    if (!n) return;
    if (n.type === "cardNode") {
      const id = (n.attrs as { cardId?: string } | undefined)?.cardId;
      if (id) out.add(id);
    }
    (n.content ?? []).forEach(walk);
  };
  walk(doc ?? undefined);
  return out;
}

/** Fixed, because the CTA is derived rather than authored. */
const CTA_CARD_ID = "cta";

/** Remembers that the creator took the template helper down. */
const TEMPLATES_DISMISSED_KEY = "stoa.compose.templates";
const noSubscription = () => () => {};
function readTemplatesDismissed() {
  try {
    return localStorage.getItem(TEMPLATES_DISMISSED_KEY) === "off";
  } catch {
    return false;
  }
}

/** Size a textarea to its words, so it reads as a growing line, not a box. */
function fitTextarea(el: HTMLTextAreaElement | null) {
  if (!el) return;
  // A hidden field measures as scrollHeight 0, which would lock it at no
  // height. Only a visible one is fitted.
  if (el.offsetParent === null) return;
  el.style.height = "0px";
  el.style.height = `${el.scrollHeight}px`;
}

export function StudioEditor({
  analystReportPrice,
  initialDraft,
  initialType,
  initialCards = [],
  hasVideoClip = false,
  videoReplaceable = false,
  aiCredits = 0,
  plans = [],
  editingPublished = false,
  popularTags = [],
  author = null,
}: {
  analystReportPrice: number | null;
  /** Who is writing, for the Today preview beside the words. */
  author?: PreviewAuthor | null;
  initialDraft?: Report | null;
  /** The type chosen on the picker, for a publication that has no row yet. */
  initialType?: PublicationType;
  /** Tag slugs by use across published work, most used first, for the tag search. */
  popularTags?: string[];
  /** The draft's saved deck, payloads intact (see listAuthorCards). */
  initialCards?: DraftCard[];
  /** The draft already has a clip, so it opens with its video module. */
  hasVideoClip?: boolean;
  /**
   * A live publication with no playable clip (failed, or never attached).
   * The video step stays editable so the author can attach one without
   * publishing a second piece.
   */
  videoReplaceable?: boolean;
  aiCredits?: number;
  plans?: Plan[];
  /**
   * This publication is already out. The prose, the cards and the tags are
   * editable and every change is disclosed; the stance, the pricing and the
   * type are frozen, so their controls are not offered.
   */
  editingPublished?: boolean;
}) {
  const initialDoc = useMemo(() => initialTiptap(initialDraft?.body), [initialDraft?.body]);

  // The type was chosen on the picker and is stored with the draft. It is
  // what the spine and the features menu are built from, and it does not
  // change: a brief that grows into a thesis is a new thesis.
  const pubType: PublicationType = initialDraft?.type
    ? publicationTypeFrom(initialDraft.type, initialDraft.call_timeframe)
    : (initialType ?? "thesis");
  const typeDef = publicationTypeDef(pubType);
  const type = contentTypeFor(pubType);
  // A Call stores like a brief: its optional reason is the summary, no body.
  const isCall = pubType === "call";
  const isBrief = pubType === "brief" || isCall;
  // The writer (the Tiptap editor) exists on every type but a brief: it is
  // the thesis's content step and an optional feature on the others.
  const hasWriter = !isBrief;
  const spine = useMemo(() => spineFor(pubType), [pubType]);
  const features = useMemo(() => featuresFor(pubType), [pubType]);

  // The file a creator picked in the video rung, held until the report is
  // locked. video_clips rows hang off a locked report, so the upload cannot
  // start until publish has returned an id.
  const videoFileRef = useRef<{ file: File; durationSeconds: number } | null>(null);
  // The ref holds the file; this holds the fact, because the screen has to
  // re-render when a clip arrives (the video step reads as done).
  const [videoChosen, setVideoChosen] = useState(hasVideoClip);
  const videoFrozen = editingPublished && !videoReplaceable;

  const [title, setTitle] = useState(initialDraft?.title ?? "");
  // The dek on every type but a brief, where it is the brief's own text.
  const [summary, setSummary] = useState(initialDraft?.summary ?? "");
  // What the Tiptap editor is built from. Normally the draft; after the
  // writer has been redrawn following a failure, the latest words, so
  // nothing typed since the last save is lost to the redraw.
  const [editorSeed, setEditorSeed] = useState<JSONContent>(initialDoc);
  // The chosen clip's object URL, kept here so the video screen can be
  // redrawn with the same picture. The file itself is in videoFileRef.
  const [clipUrl, setClipUrl] = useState<string | null>(null);
  const [docJson, setDocJson] = useState<JSONContent>(initialDoc);
  const [plainText, setPlainText] = useState(() => tiptapPlainText(initialDoc));
  const [ticker, setTicker] = useState(initialDraft?.ticker ?? "");
  // Whether the symbol in the field is a real name. Owned here rather than
  // in the stance panel because the forward button has to read it: a stance
  // on a symbol that does not resolve would chip a ticker page that does
  // not exist, so Done refuses it. A live publication's stance is frozen and
  // was checked when it went out, so nothing is looked up for it.
  const { lookup: symbolLookup, retry: retrySymbolLookup } = useSymbolLookup(
    ticker,
    !editingPublished,
  );
  // Persisted on save/publish to reports.primary_tag / secondary_tags. Seeded
  // from the draft: without this, reopening a tagged draft showed no tags and
  // the next save wrote the empty selection back over them.
  const [tags, setTags] = useState<TagSelection>(() =>
    initialDraft?.primary_tag || initialDraft?.secondary_tags?.length
      ? {
          primary: initialDraft.primary_tag ?? null,
          secondary: initialDraft.secondary_tags ?? [],
          primaryPinned: Boolean(initialDraft.primary_tag),
        }
      : EMPTY_TAGS,
  );

  // Seeded from the stored edit when the draft has one, so overlays placed
  // in an earlier session come back rather than being lost to a reload.
  const [videoEdit, setVideoEdit] = useState<VideoEdit | null>(() => {
    const stored = fromStoredVideoEdit(initialDraft?.video_edit);
    if (stored) return stored;
    return hasVideoClip || pubType === "video" ? emptyEdit(90) : null;
  });

  // The deck. One pool for the whole publication, not a step inside the video.
  // What the creator authored. The CTA is not in here: it is derived from
  // Access below, so it can never be deleted, duplicated or left behind on a
  // publication that stopped being gated.
  const [cards, setCards] = useState<DraftCard[]>(() =>
    initialCards.filter((c) => c.kind !== "unlock"),
  );
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [researchCardIds, setResearchCardIds] = useState<Set<string>>(() => collectCardIds(initialDoc));
  const [railDrawerOpen, setRailDrawerOpen] = useState(false);
  const [askSeed, setAskSeed] = useState<string | null>(null);
  const [promote, setPromote] = useState<PromoteState>(EMPTY_PROMOTE);
  const [researchDropActive, setResearchDropActive] = useState(false);
  // The stance. Null direction until chosen: a ticker on its own declares
  // none. Seeded from the draft's stance when the database has it.
  const [direction, setDirection] = useState<Direction | null>(initialDraft?.stance ?? null);
  const [callTimeframe, setCallTimeframe] = useState<CallTimeframe | null>(
    isCallTimeframe(initialDraft?.call_timeframe) ? initialDraft.call_timeframe : null,
  );
  const [access, setAccess] = useState<AccessType>(initialDraft?.access ?? "free");
  const [membersIncluded, setMembersIncluded] = useState(Boolean(initialDraft?.members_included));
  const [linkedReportId, setLinkedReportId] = useState<string | null>(initialDraft?.linked_report_id ?? null);
  const [minPlanRank, setMinPlanRank] = useState(initialDraft?.min_plan_rank ?? 0);
  const [requiredPerks, setRequiredPerks] = useState<string[]>(initialDraft?.required_perks ?? []);
  const [price, setPrice] = useState(initialDraft?.price ?? analystReportPrice ?? 7);
  const [draftId, setDraftId] = useState<string | undefined>(initialDraft?.id);
  // The id as the save path knows it, the moment a save returns one. State
  // alone is not enough: a second save that starts before the first has
  // returned would still see no id and insert a second draft row.
  const draftIdRef = useRef<string | undefined>(initialDraft?.id);
  // Saves run one after another, never side by side, for the same reason.
  const saveChainRef = useRef<Promise<void>>(Promise.resolve());
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved">("idle");
  // The draft's true state for the status line: unsaved changes, saving,
  // saved (and when), or a failure with its reason. `dirty` mirrors dirtyRef
  // for rendering; the ref stays the synchronous truth for the timer and
  // the guards.
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Said once on the stance screen when the database could not keep the
  // draft's direction between sessions (migration 0065).
  const [stanceDraftNote, setStanceDraftNote] = useState<string | null>(null);
  // An in-app link pressed with unsaved changes, held until the creator
  // decides whether to save, leave, or stay.
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const [credits, setCredits] = useState(aiCredits);
  const [factCheck, setFactCheck] = useState<FactCheckResult | null>(
    (initialDraft?.fact_check_results as FactCheckResult | null) ?? null,
  );
  const [disclosure, setDisclosure] = useState<DisclosureState>({
    positionHeld: null,
    compTied: null,
    compDetail: "",
    viewsCertified: false,
  });
  const [previewOpen, setPreviewOpen] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [templateOpen, setTemplateOpen] = useState(false);
  const [showTemplateStrip, setShowTemplateStrip] = useState(() =>
    isDocMostlyEmpty(null, initialDoc),
  );
  // The helper is an offer, and a creator who has taken it down once should
  // not have to take it down on every new draft. Read as an external store:
  // the server has no localStorage, so its snapshot is "not dismissed" and
  // the client corrects it on hydration without a state write in an effect.
  const templatesDismissed = useSyncExternalStore(
    noSubscription,
    readTemplatesDismissed,
    () => false,
  );
  const dismissTemplates = useCallback(() => {
    setShowTemplateStrip(false);
    try {
      localStorage.setItem(TEMPLATES_DISMISSED_KEY, "off");
    } catch {
      // Same: without storage it comes back next time, which is harmless.
    }
  }, []);
  const [captureStatus, setCaptureStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [savingDraft, startDraft] = useTransition();
  const editorRef = useRef<Editor | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const latestChangeRef = useRef<{ json: JSONContent; text: string }>({
    json: initialDoc,
    text: tiptapPlainText(initialDoc),
  });
  const dirtyRef = useRef(false);
  // Counts edits, so a save that finishes after a later edit cannot mark the
  // draft clean.
  const editGenRef = useRef(0);
  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    editGenRef.current += 1;
    setDirty(true);
  }, []);
  /** Wraps a setter so the change counts as unsaved work. */
  const dirtying = useCallback(
    <T,>(set: (v: T) => void) =>
      (v: T) => {
        set(v);
        markDirty();
      },
    [markDirty],
  );
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Guards the 30s autosave from firing while doPublish is in flight -- without
  // this, a tick landing mid-publish can write status:"draft" and a stale body
  // over a row publishReport just (or is concurrently) flipping to "published".
  const isPublishingRef = useRef(false);
  /** Set once the piece is out: the workspace gives way to the "It's live" screen. */
  const [live, setLive] = useState<{ id: string; videoProcessing: boolean } | null>(null);

  const hasCard = true;
  const bodyJson = useMemo(() => JSON.stringify(docJson), [docJson]);

  const onEditorChange = useCallback((change: { json: JSONContent; text: string }) => {
    latestChangeRef.current = change;
    markDirty();
    setResearchCardIds(collectCardIds(change.json));
    if (change.text.trim().length > 40) setShowTemplateStrip(false);
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    // Debounce parent state so keystrokes don't re-render the editor tree and
    // kill the slash-menu popup mid-open.
    syncTimerRef.current = setTimeout(() => {
      setDocJson(change.json);
      setPlainText(change.text);
    }, 500);
  }, [markDirty]);

  useEffect(
    () => () => {
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    },
    [],
  );

  useEffect(() => {
    setEditorReportTicker(hasCard ? ticker : undefined);
  }, [hasCard, ticker]);

  const insertNode = useCallback((node: JSONContent) => {
    editorRef.current?.chain().focus().insertContent(node).run();
  }, []);

  /* --------------------------------------------------------------- cards */

  // The deck as it is shown and stored: the creator's cards, and the CTA last
  // whenever there is something to unlock.
  const deck = useMemo(
    () =>
      access === "free"
        ? cards
        : orderedDeck([...cards, { id: CTA_CARD_ID, kind: "unlock" as const, locked: false, payload: {} }]),
    [cards, access],
  );

  // The cardNode views are mounted by ProseMirror, not by this tree, so the
  // deck reaches them through the store rather than through props.
  useEffect(() => {
    setComposeDeck(deck);
  }, [deck]);

  const usage = useMemo(() => {
    const map = new Map<string, CardUsage>();
    const inVideo = new Set<string>();
    for (const o of videoEdit?.overlays ?? []) {
      if (o.kind === "visual" && o.source.type === "card" && o.source.cardId) inVideo.add(o.source.cardId);
    }
    for (const c of cards) {
      map.set(c.id, { inVideo: inVideo.has(c.id), inResearch: researchCardIds.has(c.id) });
    }
    return map;
  }, [cards, videoEdit, researchCardIds]);

  const addCard = useCallback((kind: CardKind) => {
    const card = blankCard(kind);
    setCards((cs) => orderedDeck([...cs, card]));
    setSelectedCardId(card.id);
    markDirty();
  }, [setSelectedCardId, markDirty]);

  const updateCard = useCallback((next: DraftCard) => {
    setCards((cs) => cs.map((c) => (c.id === next.id ? next : c)));
    markDirty();
  }, [markDirty]);

  const deleteCard = useCallback((id: string) => {
    setCards((cs) => cs.filter((c) => c.id !== id));
    setSelectedCardId(null);
    markDirty();
    // The placements go with it: an overlay pointing at a deleted card would
    // render a hole, and a figure in the prose would render a placeholder.
    setVideoEdit((e) =>
      e
        ? {
            ...e,
            overlays: e.overlays.filter(
              (o) => !(o.kind === "visual" && o.source.type === "card" && o.source.cardId === id),
            ),
          }
        : e,
    );
    const editor = editorRef.current;
    if (editor) {
      const positions: number[] = [];
      editor.state.doc.descendants((node, pos) => {
        if (node.type.name === "cardNode" && node.attrs.cardId === id) positions.push(pos);
      });
      // Back to front, so an earlier deletion never shifts a later position.
      for (const pos of positions.reverse()) {
        editor.chain().deleteRange({ from: pos, to: pos + 1 }).run();
      }
    }
  }, [markDirty]);

  const reorderCards = useCallback((cardId: string, toIndex: number) => {
    setCards((cs) => {
      const from = cs.findIndex((c) => c.id === cardId);
      if (from < 0) return cs;
      return moveCard(cs, from, toIndex);
    });
    markDirty();
  }, [markDirty]);

  /** Place a card on the video's visual track, at the playhead. */
  const placeCardInVideo = useCallback(
    (cardId: string) => {
      const card = cards.find((c) => c.id === cardId);
      if (!card) return;
      setVideoEdit((e) => {
        const edit = e ?? emptyEdit(90);
        const start = Math.max(0, Math.min(0, edit.durationSeconds - 4));
        return {
          ...edit,
          overlays: [
            ...edit.overlays,
            {
              id: `o_${Math.random().toString(36).slice(2, 9)}`,
              kind: "visual" as const,
              start,
              end: Math.min(edit.durationSeconds, start + 4),
              source: { type: "card" as const, cardId, label: cardName(card) },
              mode: "inset" as const,
              position: 3,
            },
          ],
        };
      });
      setRailDrawerOpen(false);
      markDirty();
      toast.success(`${cardName(card)} added to the video`);
    },
    [cards, markDirty],
  );

  /** Place a card in the research body, as an inline figure. */
  const placeCardInResearch = useCallback(
    (cardId: string, at?: number) => {
      const card = cards.find((c) => c.id === cardId);
      const editor = editorRef.current;
      if (!card || !editor) return;
      const node = { type: "cardNode", attrs: { cardId } };
      if (typeof at === "number") editor.chain().focus().insertContentAt(at, node).run();
      else editor.chain().focus().insertContent(node).run();
      setResearchCardIds(collectCardIds(editor.getJSON()));
      setRailDrawerOpen(false);
      markDirty();
      toast.success(`${cardName(card)} added to the text`);
    },
    [cards, setRailDrawerOpen, markDirty],
  );

  /** A card dropped anywhere in the research body lands where it was dropped. */
  const onResearchDrop = useCallback(
    (e: React.DragEvent) => {
      setResearchDropActive(false);
      const cardId = readCardDrag(e);
      if (!cardId) return;
      e.preventDefault();
      const editor = editorRef.current;
      const at = editor?.view.posAtCoords({ left: e.clientX, top: e.clientY })?.pos;
      placeCardInResearch(cardId, at);
    },
    [placeCardInResearch, setResearchDropActive],
  );

  const runAssistant = useCallback((action: AssistantAction) => {
    setAskSeed(action.prompt);
    setAskOpen(true);
    setRailDrawerOpen(false);
  }, [setAskSeed, setAskOpen, setRailDrawerOpen]);

  const applyTemplate = useCallback(
    async (templateId: string) => {
      const e = editorRef.current;
      if (!e) return;
      const tpl = getTiptapTemplate(templateId);
      if (!tpl) return;

      const hasContent = !isDocMostlyEmpty(e);
      if (hasContent) {
        const ok = window.confirm(
          `Apply “${tpl.name}”? Your current draft will be kept and the template sections will be appended below.`,
        );
        if (!ok) return;
      }

      const peers = await fetchTemplatePeers(ticker);
      const applied = applyReportTemplateToEditor(e, templateId, {
        ticker,
        peers,
        mode: hasContent ? "append" : "replace",
      });
      if (applied) {
        setShowTemplateStrip(false);
        markDirty();
        const json = e.getJSON();
        latestChangeRef.current = { json, text: tiptapPlainText(json) };
        setDocJson(json);
        setPlainText(latestChangeRef.current.text);
        toast.success(`${tpl.name} applied`);
      }
    },
    [ticker, markDirty],
  );

  const getComposeContext = useCallback(() => {
    const e = editorRef.current;
    const excerpt = latestChangeRef.current.text.slice(0, 6_000);
    const selection =
      e && e.state.selection.from !== e.state.selection.to
        ? e.state.doc.textBetween(e.state.selection.from, e.state.selection.to, "\n").trim()
        : undefined;
    return {
      reportTicker: hasCard ? ticker : undefined,
      title,
      dek: summary,
      ticker: hasCard ? ticker : undefined,
      documentExcerpt: excerpt || undefined,
      selection: selection || undefined,
    };
  }, [hasCard, ticker, title, summary]);

  // Memoized on purpose: read plainly, this value made the React Compiler
  // give up on every memoized callback below it (lint's
  // preserve-manual-memoization), because the features menu reads it too.
  const clipSeconds = useMemo(
    () =>
      videoChosen && videoEdit
        ? clipPlayableSeconds(videoEdit.trimStart, videoEdit.trimEnd, videoEdit.durationSeconds)
        : 0,
    [videoChosen, videoEdit],
  );
  const feedPreviewSeconds = videoChosen ? feedPreviewSecondsForClip(clipSeconds) : null;

  // The words a save sends: a brief's text is its summary; every other type
  // has a dek and, when it has been written, a body.
  const summaryToSave = isBrief ? summary : summary || plainText.slice(0, 280);
  // A Call needs no headline of its own: it reads as the call itself.
  const titleToSave = isCall && !title.trim() ? callHeadline(ticker, direction, callTimeframe) : title;

  const persistDraft = useCallback(() => {
    const run = async () => {
      if (isPublishingRef.current) return;
      const gen = editGenRef.current;
      setSaveStatus("saving");
      setSaveError(null);
      try {
        const res = await saveDraft({
          id: draftIdRef.current,
          type,
          title: titleToSave,
          summary: summaryToSave,
          body: isBrief ? undefined : JSON.stringify(latestChangeRef.current.json),
          access,
          price: access === "paid" ? Number(price) : null,
          members_included: membersIncluded,
          linked_report_id: linkedReportId,
          feed_preview_seconds: feedPreviewSeconds,
          min_plan_rank: access === "subscribers" ? minPlanRank : 0,
          required_perks: access === "subscribers" ? requiredPerks : [],
          ticker: ticker.trim() ? ticker : null,
          direction: ticker.trim() && direction ? direction : undefined,
          primary_tag: tags.primary,
          secondary_tags: tags.secondary,
          video_edit: videoChosen ? toStoredVideoEdit(videoEdit, deck) : null,
          ...(isCall ? { call_timeframe: callTimeframe } : {}),
        });
        draftIdRef.current = res.id;
        setDraftId(res.id);
        if (res.videoEditError) toast.error(res.videoEditError);
        if (res.stanceError && ticker.trim()) setStanceDraftNote(res.stanceError);
        // Cards need the report id, so they are written after the draft row
        // exists. A card failure must not read as a lost draft: the words are
        // already saved by this point.
        if (res.id) {
          const cardRes = await saveCards(res.id, toStoredCards(deck));
          if (!cardRes.ok) toast.error(cardRes.error ?? "Could not save the cards.");
        }
        setSaveStatus("saved");
        setSavedAt(Date.now());
        setError(null);
        // Only clean if nothing changed while the save was in flight.
        if (editGenRef.current === gen) {
          dirtyRef.current = false;
          setDirty(false);
        }
      } catch (e) {
        setSaveStatus("idle");
        const msg = e instanceof Error ? e.message : "Could not save draft. Try again.";
        setSaveError(msg);
        setError(msg);
        toast.error(msg);
      }
    };
    const next = saveChainRef.current.then(run, run);
    saveChainRef.current = next;
    return next;
  }, [
    type,
    titleToSave,
    isCall,
    callTimeframe,
    summaryToSave,
    isBrief,
    access,
    minPlanRank,
    requiredPerks,
    price,
    ticker,
    direction,
    membersIncluded,
    linkedReportId,
    tags,
    deck,
    feedPreviewSeconds,
    videoChosen,
    videoEdit,
  ]);

  /**
   * Saving an edit to a publication that is already out.
   *
   * Deliberately not on the autosave timer. An autosaved edit would file a
   * public disclosure every thirty seconds while the analyst was still
   * thinking, which would turn the marker into noise and make the honest
   * signal worthless. The creator saves when they mean it.
   */
  const persistEdit = useCallback(async () => {
    if (!draftId) return;
    const gen = editGenRef.current;
    setSaveStatus("saving");
    setSaveError(null);
    try {
      const cardRes = await saveCards(draftId, toStoredCards(deck));
      if (!cardRes.ok) {
        setSaveStatus("idle");
        setSaveError(cardRes.error ?? "Could not save the cards.");
        toast.error(cardRes.error ?? "Could not save the cards.");
        return;
      }
      const res = await updatePublishedReport({
        id: draftId,
        title,
        summary,
        body: isBrief ? undefined : JSON.stringify(latestChangeRef.current.json),
        primary_tag: tags.primary,
        secondary_tags: tags.secondary,
        cardsChanged: cardRes.changed ?? false,
      });
      if (!res.ok) {
        setSaveStatus("idle");
        setSaveError(res.error ?? "Could not save the edit.");
        setError(res.error ?? "Could not save the edit.");
        toast.error(res.error ?? "Could not save the edit.");
        return;
      }
      const pendingVideo = videoFileRef.current;
      if (pendingVideo) {
        try {
          await uploadComposeClip({
            reportId: draftId,
            file: pendingVideo.file,
            title: title.trim() || summary.trim() || "Video",
            durationSeconds: pendingVideo.durationSeconds,
          });
          videoFileRef.current = null;
        } catch (err) {
          const reason = err instanceof Error ? err.message : "Upload failed.";
          setSaveStatus("idle");
          const msg = `Saved, but the video did not upload: ${reason}`;
          setSaveError(msg);
          setError(msg);
          toast.error(reason);
          return;
        }
      }
      setSaveStatus("saved");
      setSavedAt(Date.now());
      setError(null);
      if (editGenRef.current === gen) {
        dirtyRef.current = false;
        setDirty(false);
      }
      toast.success(
        pendingVideo
          ? "Saved. The video is processing and appears when it is ready."
          : (res.sections?.length ?? 0) > 0
            ? "Saved. The publication now shows an edited mark."
            : "Nothing had changed, so nothing was recorded.",
      );
    } catch (e) {
      setSaveStatus("idle");
      const msg = e instanceof Error ? e.message : "Could not save the edit. Try again.";
      setSaveError(msg);
      setError(msg);
      toast.error(msg);
    }
  }, [draftId, title, summary, isBrief, tags, deck]);

  // Where the line is between a draft worth filing and one that is not. A
  // draft row is created only once it holds something deliberate: a headline
  // or a dek of at least three characters (a stray keystroke is not a
  // draft), a word in the report, a ticker, a tag, a card, or an overlay on
  // the video. A chosen clip alone does not count: the file cannot be kept
  // between sessions anyway, so a row for it would reopen empty. Once a row
  // exists every change is saved, whatever it holds, so nothing typed is
  // ever lost to this rule.
  const worthKeeping =
    title.trim().length >= 3 ||
    summary.trim().length >= 3 ||
    Boolean(plainText.trim() || ticker.trim() || tags.primary) ||
    cards.length > 0 ||
    Boolean(videoEdit && videoEdit.overlays.length > 0);
  const hasAnything = Boolean(draftId) || worthKeeping;

  useEffect(() => {
    if (editingPublished) return;
    const t = setInterval(() => {
      if (!dirtyRef.current || !hasAnything) return;
      void persistDraft();
    }, 30_000);
    return () => clearInterval(t);
  }, [persistDraft, hasAnything, editingPublished]);

  /**
   * Leaving without noticing. A reload, a closed tab or a typed address is
   * stopped by the browser's own prompt while there is unsaved work; a tab
   * going to the background saves at once, since a phone may never bring it
   * back. Publishing navigates on purpose and is never interrupted.
   */
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current || isPublishingRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    const onHide = () => {
      if (document.visibilityState !== "hidden") return;
      if (!dirtyRef.current || isPublishingRef.current || editingPublished || !hasAnything) return;
      void persistDraft();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [persistDraft, editingPublished, hasAnything]);

  /**
   * The same guard for the app's own links (the top nav, the phone tabs, the
   * Studio arrow): a same-origin link pressed with unsaved work is held, and
   * the creator chooses to save and go, go without saving, or stay. Caught
   * in the capture phase, before Next's router sees the click.
   */
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || isPublishingRef.current) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as Element | null;
      const a = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      e.preventDefault();
      e.stopPropagation();
      setLeaveTo(leaveHrefFromAnchor(a, window.location.origin));
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  /**
   * The phone's own back swipe, or the browser's Back button. Neither can be
   * held for the dialog: by the time the page hears of it the previous page
   * is already on screen. So a draft takes the dialog's default on the way
   * out and saves. An edit to a live publication does not: saving it files
   * a public EDITED marker, which only the creator's own Save may do.
   */
  useEffect(() => {
    const onPop = () => {
      if (!dirtyRef.current || isPublishingRef.current || editingPublished || !hasAnything) return;
      void persistDraft();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [persistDraft, editingPublished, hasAnything]);

  // A stance is a ticker and a direction. Anything less never reaches the
  // server as a stance: the stance screen and the publish screen both refuse
  // it below.
  const hasStance = Boolean(ticker.trim()) && direction !== null;

  // ── The spine ──────────────────────────────────────────────────────────
  // Two or three steps, one at a time on the first pass, every step a tab
  // afterwards. A reopened draft starts at the first step it has not
  // finished; a live publication is never a first pass, so nothing is locked.
  const [stepKey, setStepKey] = useState<StepKey>(() => {
    if (editingPublished) return spine[0]!.key;
    const facts = {
      hasContent:
        pubType === "video"
          ? hasVideoClip
          : pubType === "brief"
            ? Boolean(initialDraft?.summary?.trim())
            : pubType === "thesis"
              ? tiptapPlainText(initialDoc).trim().length > 0
              : pubType === "call"
                ? Boolean(initialDraft?.ticker && initialDraft?.stance && initialDraft?.call_timeframe)
                : false,
      hasTitle: Boolean(initialDraft?.title?.trim()),
      hasTags: Boolean(initialDraft?.primary_tag),
    };
    const at = spineProgress(facts).resumeAt;
    return at >= spine.length ? "publish" : spine[at]!.key;
  });
  const [blockedNote, setBlockedNote] = useState<string | null>(null);
  const [visited, setVisited] = useState<Set<StepKey>>(() => {
    // Everything up to where the draft resumes has been walked.
    const idx = stepKey === "publish" ? spine.length : spine.findIndex((s) => s.key === stepKey);
    return new Set<StepKey>(spine.slice(0, Math.max(0, idx) + 1).map((s) => s.key));
  });
  const [firstPassDone, setFirstPassDone] = useState(editingPublished || stepKey === "publish");

  const role = roleOf(pubType, stepKey);
  const current = stepDef(pubType, stepKey);
  const spineIndex = spine.findIndex((s) => s.key === stepKey);

  /**
   * The workbench frame.
   *
   * Compose fills whatever is scrolling it, and nothing inside is pinned to
   * anything else's height. The header sits in the flow; under it the toolbox
   * rail and the canvas are two columns that scroll on their own. The frame's
   * height is measured off the scroll parent (the app shell's <main>, or the
   * document on a fixture page), never assumed from the nav. See
   * src/lib/layout/frame.ts for why this is a frame and not a sticky header.
   */
  const router = useRouter();
  const rootRef = useFrameHeight<HTMLDivElement>();
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const titleAreaRef = useRef<HTMLTextAreaElement | null>(null);

  // The headline sits on the content screen, whichever one this type has.
  const headlineVisible = stepKey === spine[0]!.key;
  useLayoutEffect(() => {
    if (!headlineVisible) return;
    fitTextarea(titleAreaRef.current);
  }, [headlineVisible, title]);

  const goStep = useCallback(
    (key: StepKey) => {
      // A screen change is a natural checkpoint: whatever this screen holds
      // is written before the next one draws, so no transition can lose work.
      if (!editingPublished && dirtyRef.current && hasAnything) void persistDraft();
      setStepKey(key);
      setBlockedNote(null);
      setVisited((v) => (v.has(key) ? v : new Set(v).add(key)));
      // Each screen is its own, so arriving at one starts at its top rather
      // than halfway down the last one. The canvas is the scroller.
      canvasRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    },
    [editingPublished, hasAnything, persistDraft],
  );

  const goNext = useCallback(() => {
    const i = spine.findIndex((s) => s.key === stepKey);
    const next = spine[i + 1];
    if (next) {
      goStep(next.key);
      return;
    }
    // The end of the spine is the publish screen, and reaching it is what
    // unlocks free movement.
    setFirstPassDone(true);
    goStep("publish");
  }, [spine, stepKey, goStep]);

  const goBack = useCallback(() => {
    const i = spine.findIndex((s) => s.key === stepKey);
    const prev = spine[i - 1];
    if (prev) goStep(prev.key);
  }, [spine, stepKey, goStep]);

  /** Everything the forward button needs to know, as plain values. */
  const advanceInput: AdvanceInput = {
    title,
    briefText: summary,
    briefMaxChars: BRIEF_MAX_CHARS,
    bodyText: plainText,
    ticker,
    direction,
    symbol: editingPublished ? "frozen" : symbolLookup.status,
    cards: cards.map((c) => ({ name: cardName(c), empty: cardIsEmpty(c) })),
    hasVideo: videoChosen,
    wordlessOverlays:
      videoEdit?.overlays.filter((o) => o.kind === "text" && !o.text.trim()).length ?? 0,
    blankVisuals:
      videoEdit?.overlays.filter(
        (o) =>
          o.kind === "visual" &&
          o.source.type === "diagram" &&
          !o.source.prompt.trim() &&
          !o.source.imageUrl,
      ).length ?? 0,
    primaryTag: tags.primary,
    boosted: promote.boostOnPublish,
    callTimeframe,
  };

  /**
   * The first thing standing between this publication and publish, in the
   * order the creator would fix it: the spine first, then any feature that
   * was opened and left half done, then the disclosures. Mirrors the
   * server-side enforcement in publishReport.
   */
  const spineBlockedBy =
    spine.map((s) => advanceFor(pubType, s.key, advanceInput).blocker).find(Boolean) ?? null;
  const featureBlockedBy =
    (["stance", "cards", "thesis"] as StepKey[])
      .filter((k) => roleOf(pubType, k) === "feature")
      .map((k) => advanceFor(pubType, k, advanceInput).blocker)
      .find(Boolean) ?? null;
  const detailsBlockedBy: string | null = (() => {
    if (featureBlockedBy) return featureBlockedBy;
    if (!tags.primary) return "Choose a primary tag.";
    // The fact-check is offered on this screen and encouraged, never required:
    // a creator publishes without it, and its result travels with the piece
    // when they do run it.
    if (!disclosuresAnswered(disclosure)) return "Answer all three disclosures.";
    return null;
  })();
  const publishBlockedBy = spineBlockedBy ?? detailsBlockedBy;

  /**
   * The toolbox exists only where the screen can take what it holds: the
   * tray where a card can be dropped or put in order, the assistant where
   * its reply has a writer to land in. Nowhere else, and never folded to
   * icons (src/lib/compose/rail.ts).
   */
  const rail = railFor(stepKey, { hasWriter, hasClip: videoChosen, frozen: videoFrozen });
  const railUseful = rail !== null;

  /** What each step holds right now, for the tracker and the menu. */
  const stepFacts: StepFacts = {
    hasVideo: videoChosen,
    hasBrief: summary.trim().length > 0,
    hasThesis: plainText.trim().length > 0,
    hasStance: hasStance && advanceFor(pubType, "stance", advanceInput).blocker === null,
    cardCount: cards.length,
    hasTitle: title.trim().length > 0,
    hasTags: Boolean(tags.primary),
    boosted: promote.boostOnPublish,
    readyToPublish: publishBlockedBy === null,
  };

  /** The menu's rows: what each feature holds, or why it is half done. */
  const featureRows: FeatureRow[] = features.map((def) => {
    const blocker = advanceFor(pubType, def.key, advanceInput).blocker;
    let added: string | null = null;
    switch (def.key) {
      case "stance":
        added = stepFacts.hasStance
          ? [
              ticker.trim().toUpperCase(),
              direction ? direction[0]!.toUpperCase() + direction.slice(1) : null,
            ]
              .filter(Boolean)
              .join(" · ")
          : null;
        break;
      case "cards":
        added = cards.length > 0 ? `${cards.length} ${cards.length === 1 ? "card" : "cards"}` : null;
        break;
      case "boost":
        added = promote.boostOnPublish ? "On" : null;
        break;
      case "thesis": {
        const n = plainText.trim() ? plainText.trim().split(/\s+/).length : 0;
        added = n > 0 ? `${n.toLocaleString("en-US")} words` : null;
        break;
      }
    }
    return {
      def,
      added,
      halfDone: blocker,
      // A live publication's stance is frozen with its ticker: it opens to
      // be read, never to be changed, and cannot be added after the fact.
      // Boosting a live piece is done from the piece in Studio, not by an edit.
      locked: editingPublished && ((def.key === "stance" && !added) || def.key === "boost"),
    };
  });

  /**
   * Taking the video out. Everything already written is kept. Offered on
   * the video screen beside Replace, not as a second forward button.
   */
  function removeVideo() {
    setVideoEdit(null);
    videoFileRef.current = null;
    setClipUrl(null);
    setVideoChosen(false);
  }

  /** The one forward button, and what it will do. */
  const advance = advanceFor(pubType, stepKey, advanceInput);
  const note = blockedNote && blockedNote === advance.blocker ? blockedNote : null;

  function pressNext() {
    if (advance.blocker) {
      // Said beside the button, where the press happened, and left there
      // until it is no longer true. Not a toast: a reason that fades is a
      // reason the creator has to re-press to read again.
      setBlockedNote(advance.blocker);
      return;
    }
    setBlockedNote(null);
    if (role === "feature") {
      // Skipping the video is leaving it out, so the empty edit goes too.
      if (stepKey === "video" && !videoChosen) setVideoEdit(null);
      goStep("publish");
      return;
    }
    goNext();
  }

  const doPublish = useCallback(async () => {
    setError(null);
    isPublishingRef.current = true;
    const editor = editorRef.current;
    const extras = {
      members_included: membersIncluded,
      linked_report_id: linkedReportId,
      feed_preview_seconds: feedPreviewSeconds,
    };
    try {
      let id = draftId;
      // Screenshot every chart between the press and the publish call, so
      // the reading view has a static image and the report gets an og:image.
      // Save first (charts upload under the report id); failures never block.
      if (hasCard && editor) {
        if (!id) {
          const res = await saveDraft({
            id: undefined,
            type,
            title,
            summary: summaryToSave,
            body: isBrief ? undefined : JSON.stringify(editor.getJSON()),
            access,
            price: access === "paid" ? Number(price) : null,
            min_plan_rank: access === "subscribers" ? minPlanRank : 0,
            required_perks: access === "subscribers" ? requiredPerks : [],
            ...extras,
            ticker: hasStance ? ticker : null,
            direction: hasStance && direction ? direction : undefined,
            primary_tag: tags.primary,
            secondary_tags: tags.secondary,
            video_edit: videoChosen ? toStoredVideoEdit(videoEdit, deck) : null,
          });
          id = res.id;
          draftIdRef.current = id;
          setDraftId(id);
        }
        setCaptureStatus("Capturing charts...");
        await captureChartScreenshots(editor, id);
        setCaptureStatus("Publishing...");
      }

      if (id) {
        const cardRes = await saveCards(id, toStoredCards(deck));
        if (!cardRes.ok) throw new Error(cardRes.error ?? "Could not save the cards.");
      }

      const finalBody = isBrief ? undefined : editor ? JSON.stringify(editor.getJSON()) : bodyJson;

      // A chosen clip can only attach to a locked report, so hold the redirect,
      // publish, upload, then navigate. Without this the clip was never sent
      // anywhere: the rung only ever held a local object URL.
      const pendingVideo = videoChosen ? videoFileRef.current : null;

      const published = await publishReport({
        id,
        type,
        title: titleToSave,
        ...(isCall ? { call_timeframe: callTimeframe } : {}),
        summary: summaryToSave,
        body: finalBody,
        access,
        price: access === "paid" ? Number(price) : null,
        min_plan_rank: access === "subscribers" ? minPlanRank : 0,
        required_perks: access === "subscribers" ? requiredPerks : [],
        ...extras,
        ticker: hasStance ? ticker : null,
        direction: hasStance && direction ? direction : undefined,
        primary_tag: tags.primary,
        secondary_tags: tags.secondary,
        video_edit: videoChosen ? toStoredVideoEdit(videoEdit, deck) : null,
        fact_check_results: factCheck as unknown as Record<string, unknown> | null,
        ...(hasCard
          ? {
              position_held: disclosure.positionHeld ?? false,
              compensation_tied: disclosure.compTied ?? false,
              compensation_detail: disclosure.compDetail || undefined,
              views_certified: disclosure.viewsCertified,
            }
          : {}),
      }, !author && !pendingVideo);

      if (!published || "error" in published) {
        const reason = published && "error" in published ? published.error : "Could not publish.";
        setError(reason);
        toast.error(reason);
        setCaptureStatus(null);
        isPublishingRef.current = false;
        return;
      }

      if (pendingVideo && published.id) {
        try {
          setCaptureStatus("Uploading video...");
          await uploadComposeClip({
            reportId: published.id,
            file: pendingVideo.file,
            title: title || summary,
            durationSeconds: pendingVideo.durationSeconds,
            onProgress: (pct) => setCaptureStatus(`Uploading video... ${Math.round(pct)}%`),
          });
          videoFileRef.current = null;
          if (author) {
            setCaptureStatus(null);
            setLive({ id: published.id, videoProcessing: true });
          } else {
            window.location.href = `/report/${published.id}`;
          }
        } catch (err) {
          // The report is already locked, so this must not read as a failed
          // publish: the clip can be attached again from the publication. Hold
          // the redirect so the reason stays on screen instead of being wiped
          // by an immediate navigation.
          const reason =
            err instanceof Error ? err.message : "Published, but the video upload failed.";
          setCaptureStatus(null);
          setError(`Published, but the video did not upload: ${reason}`);
          toast.error(reason);
          isPublishingRef.current = false;
        }
      } else if (published.id) {
        setCaptureStatus(null);
        setLive({ id: published.id, videoProcessing: false });
      }
    } catch (e) {
      if (e instanceof Error && !e.message.includes("NEXT_REDIRECT")) {
        setError(e.message);
        toast.error(e.message);
        setCaptureStatus(null);
        isPublishingRef.current = false;
      }
    }
  }, [
    author,
    draftId,
    type,
    title,
    titleToSave,
    isCall,
    callTimeframe,
    summary,
    summaryToSave,
    isBrief,
    bodyJson,
    access,
    minPlanRank,
    requiredPerks,
    price,
    hasCard,
    hasStance,
    ticker,
    direction,
    factCheck,
    videoChosen,
    videoEdit,
    disclosure,
    tags,
    deck,
    membersIncluded,
    linkedReportId,
    feedPreviewSeconds,
    setError,
    setDraftId,
    setCaptureStatus,
  ]);

  function onPublishClick() {
    if (publishBlockedBy) {
      // The thing that is missing lives on a screen, so say what it is and
      // let the creator go and fix it rather than opening a panel over it.
      toast.message(publishBlockedBy);
      return;
    }
    start(async () => {
      try {
        await doPublish();
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Publish failed. Try again.";
        setError(msg);
        toast.error(msg);
      }
    });
  }

  /* LEFT: what this screen can take, by railFor. */
  const toolbox = (
    <>
      {rail?.tray ? (
        <CardTray
          cards={deck}
          usage={usage}
          selectedId={selectedCardId}
          onSelect={setSelectedCardId}
          onAdd={() => setLibraryOpen(true)}
          onReorder={reorderCards}
          onPlaceInVideo={placeCardInVideo}
          onPlaceInResearch={placeCardInResearch}
          hasVideo={videoChosen}
          hasResearch={hasWriter}
        />
      ) : null}
      {rail?.assistant ? (
        <AiAssistant
          onRun={runAssistant}
          credits={credits}
          askOpen={askOpen}
          onAsk={() => {
            setAskOpen(true);
            setRailDrawerOpen(false);
          }}
        >
          {hasWriter ? (
            <FactCheckerPanel
              text={plainText}
              credits={credits}
              initialResult={factCheck}
              onCreditsChange={setCredits}
              onResult={setFactCheck}
            />
          ) : null}
          {hasWriter && editor ? (
            <VisualizeSelectionMenu
              editor={editor}
              reportTicker={ticker || undefined}
              variant="button"
            />
          ) : null}
          {hasWriter ? (
            <button
              type="button"
              aria-label="Report templates"
              onClick={() => setTemplateOpen(true)}
              className="flex h-8 w-full items-center gap-1.5 rounded-button border border-border px-2.5 text-ticker font-medium text-text-mute transition-colors hover:text-text focus-ring"
            >
              <SquaresFour size={15} />
              Templates
            </button>
          ) : null}
        </AiAssistant>
      ) : null}
    </>
  );

  /** The writing screens carry a live picture of the post as it will sit on Today. */
  const showPreview = Boolean(author) && role === "spine" && (stepKey === "brief" || stepKey === "thesis" || (isCall && stepKey === "stance"));

  /** The heading over the screen, with its one coral word. */
  const heading: { title: string; accent: string } = (() => {
    switch (stepKey) {
      case "video":
        return videoChosen || editingPublished
          ? { title: "Your video", accent: "video" }
          : { title: "Add your video", accent: "video" };
      case "brief":
        return { title: "Write your take", accent: "take" };
      case "thesis":
        return role === "feature"
          ? { title: "Add a thesis", accent: "thesis" }
          : { title: "Write your report", accent: "report" };
      case "stance":
        return isCall ? { title: "Make your call", accent: "call" } : { title: "Your stance", accent: "stance" };
      case "cards":
        return { title: "Your cards", accent: "cards" };
      case "boost":
        return { title: "Boost it", accent: "Boost" };
      case "publish":
        if (editingPublished) return { title: "Edit what's live", accent: "live" };
        return stepFacts.readyToPublish
          ? { title: "Ready to publish", accent: "publish" }
          : { title: "Almost ready to publish", accent: "publish" };
    }
  })();

  const back =
    role === "spine"
      ? spineIndex > 0
        ? { label: "Back", onPress: goBack }
        : null
      : role === "feature"
        ? { label: "Back to publish", onPress: () => goStep("publish") }
        : { label: "Back", onPress: () => goStep(spine[spine.length - 1]!.key) };

  const next = role === "publish" ? null : { label: advance.label, onPress: pressNext };

  /* The headline and the dek. A textarea, not an input: a headline is one
     thought but rarely one line, and an input clips whatever a 390px screen
     cannot hold. It grows with its words and Enter moves on rather than
     breaking the line. Rendered once, on the type's content screen: above
     the take and the report, under the clip. */
  const headlineFields = (
    <>
      <label htmlFor="report-title" className="sr-only">
        Headline
      </label>
      <textarea
        id="report-title"
        value={title}
        rows={1}
        onChange={(e) => {
          setTitle(e.target.value.replace(/\n/g, " "));
          markDirty();
          fitTextarea(e.currentTarget);
        }}
        ref={titleAreaRef}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            // On to the next field, not a line break: the take on a brief, the dek elsewhere.
            document.getElementById(isBrief ? "brief-text" : "report-summary")?.focus();
          }
        }}
        placeholder="Headline"
        dir="auto"
        autoFocus={!editingPublished && (stepKey === "brief" || stepKey === "thesis")}
        className={cn(
          "user-copy mb-2 min-h-[2.75rem] w-full resize-none overflow-hidden bg-transparent font-semibold leading-tight tracking-tight text-text placeholder:text-text-mute focus:outline-none",
          stepKey === "video" ? "text-headline md:min-h-[3rem] md:text-headline" : "text-headline md:min-h-[3.25rem] md:text-headline",
        )}
        style={{ fontFamily: "var(--font-display)" }}
      />
      {isBrief ? null : (
        <>
          <label htmlFor="report-summary" className="sr-only">
            Dek
          </label>
          <input
            id="report-summary"
            value={summary}
            onChange={(e) => {
              setSummary(e.target.value);
              markDirty();
            }}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              if (stepKey === "thesis") editorRef.current?.commands.focus("end");
            }}
            placeholder="One line under the headline. Optional."
            dir="auto"
            className="user-copy mb-5 w-full bg-transparent text-title text-text-mute placeholder:text-text-mute focus:outline-none"
          />
        </>
      )}
    </>
  );

  if (live && author) {
    return (
      <ItsLive
        reportId={live.id}
        videoProcessing={live.videoProcessing}
        preview={{
          author,
          type: contentTypeFor(pubType),
          headline: titleToSave,
          deck: summary,
          excerpt: isBrief ? null : plainText.slice(0, 600),
          ticker: hasStance && ticker.trim() ? ticker.trim().toUpperCase() : null,
          direction: hasStance ? direction : null,
          access,
          readMinutes: isBrief ? null : readMinutesFor(plainText),
          callTimeframe: isCall ? callTimeframeLabel(callTimeframe) : null,
        }}
      />
    );
  }

  return (
    // The class height is only the guess for the server-rendered paint; the
    // effect above measures the real room and overrides it before first paint.
    <div
      ref={rootRef}
      data-compose-root
      className="flex h-[calc(var(--app-h)-var(--nav-h))] min-h-0 flex-col overflow-hidden"
    >
      {/* The header is one block in the flow, with the tracker in the middle
          of the bar. Nothing sticks. The columns under it scroll, so it never has to. */}
      <div className="shrink-0 bg-paper">
        <ComposeHeader
          crumb={typeDef.label}
          steps={
            <StepNav
              steps={spine}
              current={role === "spine" ? stepKey : null}
              stateOf={(k) => stepState(k, stepFacts)}
              reachable={(k) => firstPassDone || visited.has(k)}
              onGo={goStep}
              publish={{ reachable: firstPassDone || visited.has("publish"), onGo: () => goStep("publish") }}
            />
          }
        >
          {captureStatus ? (
            <span className="t-meta max-w-[16rem] truncate text-ticker text-text" aria-live="polite">
              {captureStatus}
            </span>
          ) : null}
          {railUseful ? (
            <RailOpenButton onClick={() => setRailDrawerOpen(true)} cardCount={cards.length} />
          ) : null}
          {error && !dirty ? (
            <span className="t-meta max-w-[14rem] truncate text-ticker text-[var(--error)]" role="alert">
              {error}
            </span>
          ) : null}
          {editingPublished ? (
            <>
              <Button variant="ghost" size="sm" onClick={() => setPreviewOpen(true)}>
                Preview
              </Button>
              <Button
                size="sm"
                disabled={savingDraft}
                onClick={() => startDraft(() => persistEdit())}
                className="shrink-0"
              >
                <FloppyDisk size={16} />
                {savingDraft ? "Saving..." : "Save changes"}
              </Button>
            </>
          ) : (
            // The draft's state, where the design puts it. On a phone it
            // sits beside the forward button instead, where there is room.
            <span className="hidden md:inline">
              <span className="inline-block align-middle">
                <SaveStatus
                  dirty={dirty}
                  saving={saveStatus === "saving" || savingDraft}
                  savedAt={savedAt}
                  error={saveError}
                />
              </span>
            </span>
          )}
        </ComposeHeader>

      </div>

      {/* LEFT is what you build with; the spine is what you publish as. */}
      <div className="flex min-h-0 min-w-0 flex-1">
        {railUseful ? (
          <ComposeRail>{toolbox}</ComposeRail>
        ) : null}

        {/* Canvas: one screen at a time. Compose is a working surface, not
            an article, so the canvas takes the standard page width; only the
            prose keeps a measure, and that is set on the writer. */}
        <div
          ref={canvasRef}
          className="scroll-area min-h-0 min-w-0 flex-1 overflow-y-auto pb-[var(--tab-h)]"
        >
          <div
            className={cn(
              "mx-auto w-full px-4 py-6 md:px-8 md:py-10",
              showPreview
                ? "grid max-w-[var(--w-standard)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]"
                : stepKey === "thesis"
                  ? "max-w-[60rem]"
                  : "max-w-[var(--w-standard)]",
            )}
          >
            <div className="min-w-0">
            {/* Editing something already published is a different act from
                writing a draft, and the creator should know what it costs
                before they type. Brass, not rust: correcting yourself in the
                open is the right thing to do. */}
            {editingPublished ? (
              <div className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-inner bg-surface-2 px-3.5 py-2.5 text-ticker">
                <span className="rounded-chip bg-coral px-2.5 py-0.5 font-semibold">Live</span>
                <span className="text-text">Edits show an edited mark</span>
                <span className="num text-text-mute">
                  Locked:{" "}
                  {[
                    hasStance && ticker.trim()
                      ? `${ticker.trim().toUpperCase()}${direction ? ` ${direction[0]!.toUpperCase()}${direction.slice(1)}` : ""}`
                      : null,
                    typeDef.label,
                    access === "free" ? "Free" : access === "paid" ? "One-time unlock" : "Premium",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {videoReplaceable ? (
                  <span className="w-full text-text-mute">
                    No playable clip yet. Attach one on the video step, then save.
                  </span>
                ) : null}
              </div>
            ) : null}

            <StepFrame
              title={heading.title}
              accent={heading.accent}
              hideTitle={
                (role === "spine" && (stepKey === "brief" || stepKey === "thesis")) ||
                stepKey === "stance" ||
                stepKey === "boost"
              }
              blurb={
                editingPublished && stepKey === "video"
                  ? videoReplaceable
                    ? "There is no playable clip on this publication yet. Choose one here, then save."
                    : "The clip and what is on it can't change."
                  : current.blurb
              }
              back={back}
              next={next}
              note={note}
              status={
                <span className="md:hidden">
                  <SaveStatus
                    dirty={dirty}
                    saving={saveStatus === "saving" || savingDraft}
                    savedAt={savedAt}
                    error={saveError}
                  />
                </span>
              }
            >
              {/* Each screen's content sits inside its own boundary, so a
                  screen that fails to draw is redrawn on its own while the
                  workspace above it, and everything it holds, stays put. */}

              {/* THE WRITER. Always mounted on every type that has one,
                  hidden off-screen: the Tiptap instance holds the charts the
                  publish path screenshots, and losing it on a screen change
                  would lose them. Prose is the one thing on the canvas that
                  wants a measure, so the column is capped here and nowhere
                  else. */}
              {hasWriter ? (
                <StepErrorBoundary
                  label="The report"
                  onReset={() => setEditorSeed(latestChangeRef.current.json)}
                >
                  <DevCrash step="thesis" />
                  <div
                    className={cn(
                      stepKey !== "thesis" && "hidden",
                      pubType === "thesis" && "rounded-panel border border-border bg-surface px-4 py-5 md:px-10 md:py-9",
                    )}
                  >
                    {/* The headline leads the report. Only on a thesis: on
                        the other types the writer is a feature and the
                        headline lives on their own content screen. */}
                    {pubType === "thesis" ? <div className="max-w-[60rem]">{headlineFields}</div> : null}
                    {showTemplateStrip && !templatesDismissed && (
                      <ReportTemplateStrip onApply={applyTemplate} onDismiss={dismissTemplates} />
                    )}
                    <div
                      onDragOver={(e) => {
                        if (!isCardDrag(e)) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = "copy";
                        setResearchDropActive(true);
                      }}
                      onDragLeave={() => setResearchDropActive(false)}
                      onDrop={onResearchDrop}
                      className={cn(
                        "rounded-panel transition-colors",
                        researchDropActive &&
                          "bg-[var(--accent-weak)] ring-2 ring-[var(--ink)]",
                      )}
                    >
                      <TiptapEditor
                        initialContent={editorSeed}
                        onChange={onEditorChange}
                        reportTicker={hasCard ? ticker || undefined : undefined}
                        onReady={(e) => {
                          editorRef.current = e;
                          setEditor(e);
                        }}
                      />
                    </div>
                  </div>
                </StepErrorBoundary>
              ) : null}

              {/* THE TAKE. A brief is its text and nothing else. */}
              {stepKey === "brief" ? (
                <StepErrorBoundary label="The take">
                  <DevCrash step="brief" />
                  <div className="max-w-[60rem] rounded-panel border border-border bg-surface px-4 py-5 md:px-8 md:py-7">
                    {headlineFields}
                    <label htmlFor="brief-text" className="sr-only">
                      The take
                    </label>
                    <textarea
                      id="brief-text"
                      value={summary}
                      maxLength={BRIEF_MAX_CHARS}
                      onChange={(e) => {
                        setSummary(e.target.value.slice(0, BRIEF_MAX_CHARS));
                        markDirty();
                      }}
                      placeholder="Say the one thing."
                      rows={6}
                      dir="auto"
                      className="user-copy w-full resize-none rounded-inner border border-transparent bg-surface-2 p-4 text-title leading-relaxed text-text placeholder:text-text-mute focus:outline-none focus-visible:border-[var(--ink)]"
                    />
                    <p className="num mt-2 text-ticker text-text-mute">
                      {summary.trim().length} / {BRIEF_MAX_CHARS}
                    </p>
                  </div>
                </StepErrorBoundary>
              ) : null}

              {/* THE STANCE. A feature on every type. */}
              {stepKey === "stance" ? (
                <StepErrorBoundary label="The stance">
                <DevCrash step="stance" />
                <div className="max-w-[48rem]">
                <StancePanel
                  ticker={ticker}
                  onTicker={dirtying(setTicker)}
                  lookup={symbolLookup}
                  onRetryLookup={retrySymbolLookup}
                  frozen={editingPublished}
                  direction={direction}
                  onDirection={dirtying(setDirection)}
                  call={
                    isCall
                      ? {
                          timeframe: callTimeframe,
                          onTimeframe: dirtying(setCallTimeframe),
                          reason: summary,
                          onReason: dirtying(setSummary),
                          maxReason: BRIEF_MAX_CHARS,
                        }
                      : undefined
                  }
                />
                </div>
                {stanceDraftNote ? (
                  <p className="mt-3 text-ticker leading-snug text-text-mute" role="status">
                    {stanceDraftNote}
                  </p>
                ) : null}
                </StepErrorBoundary>
              ) : null}

              {/* CARDS. One obvious way to make the first one, and the deck
                  once there is one. No copy about what a card is. */}
              {stepKey === "cards" ? (
                <StepErrorBoundary label="Cards">
                <DevCrash step="cards" />
                <CardsScreen
                  typeNoun={typeDef.key}
                  cards={cards}
                  usage={usage}
                  onEdit={setSelectedCardId}
                  onAdd={addCard}
                  onMove={reorderCards}
                  onDraftFromText={hasWriter ? () => runAssistant(ASSISTANT_ACTIONS[0]!) : undefined}
                />
                </StepErrorBoundary>
              ) : null}

              {/* VIDEO. Mounted on the video type and hidden off-screen, so
                  the loaded clip and its object URL survive a move to another
                  screen and back. */}
              {pubType === "video" ? (
                <StepErrorBoundary label="Video">
                <DevCrash step="video" />
                <div className={cn(stepKey !== "video" && "hidden")}>
                  {clipSeconds > 0 && feedPreviewSeconds ? (
                    <p className="mb-4 text-ticker leading-snug text-text-mute">
                      The Feed plays the first {feedPreviewSeconds} seconds. The full clip stays on the publication.
                    </p>
                  ) : null}
                  <VideoRung
                    initialSrc={clipUrl}
                    stage="all"
                    value={videoEdit ?? undefined}
                    onChange={dirtying(setVideoEdit)}
                    onFile={(file, durationSeconds) => {
                      videoFileRef.current = { file, durationSeconds };
                      setClipUrl(URL.createObjectURL(file));
                      setVideoChosen(true);
                      markDirty();
                    }}
                    hasClip={videoChosen}
                    onRemove={videoFrozen ? undefined : removeVideo}
                    onMakeCard={videoFrozen ? undefined : () => setLibraryOpen(true)}
                    frozen={videoFrozen}
                    cards={deck}
                    chrome={false}
                    ticker={ticker.trim() || undefined}
                  />
                  {/* The headline, under the clip. The video stays the
                      focus: one quiet field below the editor, no preview
                      cards, and it is asked for by Continue only once the
                      clip is in. */}
                  <div className="mt-8 max-w-[60rem] border-t border-border pt-5">
                    <p className="num mb-2 text-ticker text-text-mute">
                      Headline
                    </p>
                    {headlineFields}
                  </div>
                </div>
                </StepErrorBoundary>
              ) : null}

              {/* BOOST. */}
              {stepKey === "boost" ? (
                <StepErrorBoundary label="Boost">
                <div className="max-w-[48rem]">
                  <PromotePanel state={promote} onChange={dirtying(setPromote)} />
                </div>
                </StepErrorBoundary>
              ) : null}

              {/* PUBLISH. */}
              {stepKey === "publish" ? (
                <StepErrorBoundary label="Publish">
                <DevCrash step="publish" />
                <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
                  <div className="flex min-w-0 flex-col gap-5">
                    <Band block className="band-flush" title="Where it shows up" accent="shows up">
                      <TagPicker
                        value={tags}
                        onChange={dirtying(setTags)}
                        popular={popularTags}
                        hasStance={hasStance}
                        stanceSector={
                          hasStance
                            ? (UNIVERSE.find((u) => u.ticker === ticker.trim().toUpperCase())?.sector ??
                              null)
                            : null
                        }
                      />
                    </Band>
                    <FeaturesMenu typeNoun={typeDef.key} rows={featureRows} onOpen={goStep} />
                    {editingPublished ? null : (
                    <PublishPanel
                      ticker={ticker}
                      access={access}
                      onAccess={dirtying(setAccess)}
                      price={price}
                      onPrice={dirtying(setPrice)}
                      membersIncluded={membersIncluded}
                      onMembersIncluded={dirtying(setMembersIncluded)}
                      minPlanRank={minPlanRank}
                      onMinPlanRank={dirtying(setMinPlanRank)}
                      requiredPerks={requiredPerks}
                      onRequiredPerks={dirtying(setRequiredPerks)}
                      plans={plans}
                      disclosure={disclosure}
                      onDisclosure={setDisclosure}
                    />
                    )}
                    {hasWriter && plainText.trim() ? (
                      <FactCheckerPanel
                        text={plainText}
                        credits={credits}
                        initialResult={factCheck}
                        onCreditsChange={setCredits}
                        onResult={setFactCheck}
                      />
                    ) : null}
                    <CompanionPicker
                      currentId={draftId}
                      type={pubType}
                      value={linkedReportId}
                      onChange={setLinkedReportId}
                    />
                  </div>
                  <div className="flex flex-col gap-3 lg:sticky lg:top-20">
                    {author ? (
                      <TodayPreview
                        author={author}
                        type={contentTypeFor(pubType)}
                        headline={titleToSave}
                        deck={summary}
                        excerpt={isBrief ? null : plainText.slice(0, 600)}
                        ticker={hasStance && ticker.trim() ? ticker.trim().toUpperCase() : null}
                        direction={hasStance ? direction : null}
                        access={access}
                        readMinutes={isBrief ? null : readMinutesFor(plainText)}
                        callTimeframe={isCall ? callTimeframeLabel(callTimeframe) : null}
                      />
                    ) : null}
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(true)}
                      className="focus-ring w-full rounded-inner border border-border bg-surface px-3 py-2 text-center text-ticker text-text hover:border-[var(--ink)]"
                    >
                      Open the full preview
                    </button>
                    {editingPublished ? (
                      <PublishButton
                        label="Save changes"
                        disabledReason={tags.primary ? null : "Choose a primary tag."}
                        onPublish={() => startDraft(() => persistEdit())}
                        pending={savingDraft}
                        busyLabel="Saving..."
                        error={error}
                      />
                    ) : (
                      <PublishButton
                        label={`Publish ${typeDef.key}`}
                        disabledReason={publishBlockedBy}
                        onPublish={onPublishClick}
                        pending={pending}
                        busyLabel={captureStatus}
                        error={error}
                      />
                    )}
                  </div>
                </div>
                </StepErrorBoundary>
              ) : null}
            </StepFrame>
            </div>
            {showPreview && author ? (
              <TodayPreview
                author={author}
                type={contentTypeFor(pubType)}
                headline={titleToSave}
                deck={summary}
                excerpt={isBrief ? null : plainText.slice(0, 600)}
                ticker={ticker.trim() ? ticker.trim().toUpperCase() : null}
                direction={direction}
                access={access}
                readMinutes={isBrief ? null : readMinutesFor(plainText)}
                        callTimeframe={isCall ? callTimeframeLabel(callTimeframe) : null}
              />
            ) : null}
          </div>
        </div>
      </div>

      {railUseful ? (
        <ComposeRailDrawer open={railDrawerOpen} onClose={() => setRailDrawerOpen(false)}>
          {toolbox}
        </ComposeRailDrawer>
      ) : null}

      <CardLibrary open={libraryOpen} onOpenChange={setLibraryOpen} onPick={addCard} />

      <CardEditorDialog
        card={cards.find((c) => c.id === selectedCardId) ?? null}
        onChange={updateCard}
        onDelete={() => selectedCardId && deleteCard(selectedCardId)}
        onClose={() => setSelectedCardId(null)}
        // Done means "finished for now", so on a draft it also saves, the
        // same save the header button makes. On a live publication saving is
        // a disclosed act the creator does on purpose, so Done only closes
        // and says where the save is.
        onDone={() => {
          setSelectedCardId(null);
          if (!editingPublished) startDraft(() => persistDraft());
        }}
        doneNote={
          editingPublished
            ? "Kept. Press Save changes to record the edit."
            : "Saved with the draft."
        }
      />

      <PublishPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={title}
        dek={isBrief ? "" : summary}
        cards={cards}
      />

      <AskPanel
        open={askOpen}
        seed={askSeed}
        onClose={() => {
          setAskOpen(false);
          setAskSeed(null);
        }}
        context={{ ticker, title, dek: summary }}
        credits={credits}
        onCreditsChange={setCredits}
        onInsertNode={insertNode}
        editor={editor}
        getEditorContext={getComposeContext}
        onApplyTemplate={applyTemplate}
      />

      <ReportTemplatePicker
        open={templateOpen}
        onClose={() => setTemplateOpen(false)}
        ticker={ticker || undefined}
        onApply={applyTemplate}
        anchor="compose"
      />

      <LeaveDialog
        href={leaveTo}
        published={editingPublished}
        // Nothing here would be filed as a draft yet, so the dialog says so
        // and offers no save: a chosen clip is the one thing it can hold.
        nothingToKeep={!editingPublished && !hasAnything}
        saving={saveStatus === "saving" || savingDraft}
        onStay={() => setLeaveTo(null)}
        onLeave={() => {
          if (!leaveTo) return;
          dirtyRef.current = false;
          setDirty(false);
          goToLeaveHref(router, leaveTo);
        }}
        onSaveAndLeave={() => {
          if (!leaveTo) return;
          startDraft(async () => {
            if (editingPublished) await persistEdit();
            else if (hasAnything) await persistDraft();
            if (dirtyRef.current && (editingPublished || hasAnything)) return;
            dirtyRef.current = false;
            setDirty(false);
            goToLeaveHref(router, leaveTo);
          });
        }}
      />
    </div>
  );
}

function readMinutesFor(text: string): number | null {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  return words > 0 ? Math.max(1, Math.round(words / 230)) : null;
}
