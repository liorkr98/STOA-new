"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Lock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/design/cn";
import { createPostAction, hideQuestionAction, type AttachInput } from "@/app/actions/boardrooms";
import { AttachMenu, AttachPreview } from "./attach";

export interface OpenQuestion {
  id: string;
  body: string;
  asked: number;
  askedBy: string;
}

/**
 * The creator's box at the top of their Boardroom: a title, the words, one
 * attachment, and who sees it. Answering a member's question starts here too.
 */
export function PostComposer({ slug, questions }: { slug: string; questions: OpenQuestion[] }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [attach, setAttach] = useState<AttachInput | null>(null);
  const [membersOnly, setMembersOnly] = useState(false);
  const [answering, setAnswering] = useState<OpenQuestion | null>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function post() {
    setError(null);
    start(async () => {
      const res = await createPostAction({ slug, title, body, membersOnly, questionId: answering?.id ?? null, attach });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setTitle("");
      setBody("");
      setAttach(null);
      setMembersOnly(false);
      setAnswering(null);
      router.refresh();
    });
  }

  function hide(q: OpenQuestion) {
    setHidden((s) => new Set(s).add(q.id));
    if (answering?.id === q.id) setAnswering(null);
    start(async () => {
      const res = await hideQuestionAction(slug, q.id);
      if (!res.ok) {
        setHidden((s) => {
          const next = new Set(s);
          next.delete(q.id);
          return next;
        });
        setError(res.error);
      }
    });
  }

  const open = questions.filter((q) => !hidden.has(q.id));
  const ready = body.trim().length > 0 || attach !== null;

  return (
    <section aria-label="Post to your Boardroom" className="rounded-panel border border-border bg-surface p-5">
      {answering && (
        <div className="mb-3 flex items-start gap-3 rounded-inner bg-surface-2 px-4 py-3">
          <p className="min-w-0 flex-1 text-body">
            <span className="t-meta block">Answering {answering.askedBy}</span>
            {answering.body}
          </p>
          <button type="button" onClick={() => setAnswering(null)} aria-label="Stop answering" className="tap-target focus-ring rounded-chip text-text-mute hover:text-text">
            <X size={16} aria-hidden />
          </button>
        </div>
      )}
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={140}
        placeholder="Title (optional)"
        aria-label="Title"
        className="w-full bg-transparent text-body font-semibold outline-none placeholder:text-text-mute"
      />
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={4000}
        rows={3}
        placeholder={answering ? "Your answer" : "What do you want your members to see?"}
        aria-label="Post"
        className="mt-2 w-full resize-none bg-transparent text-body outline-none [field-sizing:content] placeholder:text-text-mute"
      />
      {attach && (
        <div className="mt-2">
          <AttachPreview attach={attach} onRemove={() => setAttach(null)} />
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-border pt-3">
        <AttachMenu onPick={setAttach} canPoll />
        <label className="inline-flex cursor-pointer items-center gap-2 text-ticker">
          <input type="checkbox" checked={membersOnly} onChange={(e) => setMembersOnly(e.target.checked)} className="h-4 w-4 accent-[var(--ink)]" />
          <Lock size={14} aria-hidden />
          Members only
        </label>
        <Button size="sm" className="ml-auto" onClick={post} disabled={pending || !ready}>
          {pending ? "Posting" : answering ? "Post answer" : "Post"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="t-meta mt-2 text-error">
          {error}
        </p>
      )}

      {open.length > 0 && (
        <div className="mt-5 border-t border-border pt-4">
          <p className="t-meta">Questions from members</p>
          <ul className="mt-2 flex flex-col gap-2">
            {open.slice(0, 5).map((q) => (
              <li key={q.id} className={cn("flex flex-wrap items-center gap-3 rounded-inner bg-surface-2 px-3 py-2.5", answering?.id === q.id && "ring-1 ring-text")}>
                <p className="min-w-0 flex-1 text-body">
                  {q.body}
                  <span className="t-meta block">
                    {q.askedBy} · asked by {q.asked.toLocaleString("en-US")}
                  </span>
                </p>
                <Button size="sm" variant="ghost" onClick={() => setAnswering(q)}>
                  Answer
                </Button>
                <Button size="sm" variant="plain" onClick={() => hide(q)}>
                  Hide
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
