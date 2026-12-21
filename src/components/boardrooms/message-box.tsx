"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AttachInput } from "@/app/actions/boardrooms";
import type { BoardroomMessage } from "@/lib/db/boardrooms";
import { AttachMenu, AttachPreview } from "./attach";

/**
 * The box under a post and in a live night: words plus one optional
 * stance, ticker, chart or Stoa post. Enter sends, Shift+Enter breaks a line.
 */
export function MessageBox({
  placeholder,
  label,
  send,
  onSent,
  maxLength = 2000,
}: {
  placeholder: string;
  label: string;
  send: (body: string, attach: AttachInput | null) => Promise<{ ok: true; message: BoardroomMessage } | { ok: false; error: string }>;
  onSent?: (m: BoardroomMessage) => void;
  maxLength?: number;
}) {
  const [body, setBody] = useState("");
  const [attach, setAttach] = useState<AttachInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [held, setHeld] = useState(false);
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLTextAreaElement>(null);

  function submit() {
    if (pending || (!body.trim() && !attach)) return;
    setError(null);
    setHeld(false);
    start(async () => {
      const res = await send(body, attach);
      if (res.ok) {
        setBody("");
        setAttach(null);
        setHeld(Boolean(res.message.held_at));
        onSent?.(res.message);
        inputRef.current?.focus();
      } else {
        setError(res.error);
      }
    });
  }

  return (
    <div>
      {attach && (
        <div className="mb-2">
          <AttachPreview attach={attach} onRemove={() => setAttach(null)} />
        </div>
      )}
      <div className="flex items-end gap-2">
        <AttachMenu onPick={setAttach} />
        <textarea
          ref={inputRef}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          rows={1}
          maxLength={maxLength}
          placeholder={placeholder}
          aria-label={label}
          className="max-h-40 min-h-10 flex-1 resize-none rounded-[20px] border border-border bg-surface px-4 py-2 text-body outline-none [field-sizing:content] focus:border-border-strong"
        />
        <Button onClick={submit} disabled={pending || (!body.trim() && !attach)} aria-label="Send" className="h-10 w-10 shrink-0 px-0">
          <ArrowUp size={18} aria-hidden />
        </Button>
      </div>
      {error && (
        <p role="alert" className="t-meta mt-1.5 text-error">
          {error}
        </p>
      )}
      {held && (
        <p role="status" className="t-meta mt-1.5">
          The Guard bot is holding this until the creator or a moderator looks at it. Only you can see it for now.
        </p>
      )}
    </div>
  );
}
