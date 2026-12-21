"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/design/cn";
import { askAction, meTooAction } from "@/app/actions/boardrooms";

export interface AskQuestion {
  id: string;
  body: string;
  asked: number;
  mine: boolean;
}

/** Ask the creator, and add "me too" to what others asked. Members only. */
export function AskBox({ slug, firstName, questions, canAsk, blockedReason }: { slug: string; firstName: string; questions: AskQuestion[]; canAsk: boolean; blockedReason: string | null }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, start] = useTransition();

  function ask() {
    setError(null);
    setSent(false);
    start(async () => {
      const res = await askAction(slug, text);
      if (res.ok) {
        setText("");
        setSent(true);
        router.refresh();
      } else setError(res.error);
    });
  }

  return (
    <div>
      {canAsk ? (
        <>
          <label htmlFor="ask" className="text-ticker font-semibold">
            Your question
          </label>
          <textarea
            id="ask"
            rows={3}
            maxLength={300}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`What would you like ${firstName} to cover?`}
            className="mt-1.5 w-full resize-none rounded-field border border-border-strong bg-surface px-3 py-2.5 text-body focus-ring"
          />
          <Button size="sm" className="mt-2" onClick={ask} disabled={pending || text.trim().length < 5}>
            {pending ? "Sending" : "Send"}
          </Button>
          {error && <p role="alert" className="t-meta mt-1.5 text-error">{error}</p>}
          {sent && <p role="status" className="t-meta mt-1.5">Sent. {firstName} sees it with the others.</p>}
        </>
      ) : (
        <p className="t-meta">{blockedReason}</p>
      )}
      {questions.length > 0 && (
        <>
          <p className="t-meta mt-5">Asked this week</p>
          <ul className="mt-2 flex flex-col gap-2">
            {questions.map((q) => (
              <MeTooRow key={q.id} slug={slug} q={q} canVote={canAsk} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function MeTooRow({ slug, q, canVote }: { slug: string; q: AskQuestion; canVote: boolean }) {
  const [mine, setMine] = useState(q.mine);
  const [count, setCount] = useState(q.asked);
  const [pending, start] = useTransition();

  function toggle() {
    const next = !mine;
    setMine(next);
    setCount((c) => c + (next ? 1 : -1));
    start(async () => {
      const res = await meTooAction(slug, q.id, next);
      if (!res.ok) {
        setMine(!next);
        setCount((c) => c + (next ? -1 : 1));
      }
    });
  }

  return (
    <li className="flex items-center gap-3 rounded-inner bg-surface-2 px-3 py-2.5 text-ticker">
      <span className="flex-1 text-body">{q.body}</span>
      <button
        type="button"
        onClick={toggle}
        disabled={!canVote || pending}
        aria-pressed={mine}
        className={cn(
          "tap-target focus-ring shrink-0 whitespace-nowrap rounded-chip border px-2.5 py-1 font-semibold",
          mine ? "border-text bg-surface" : "border-border-strong bg-surface",
        )}
      >
        Me too · <span className="num">{count}</span>
      </button>
    </li>
  );
}
