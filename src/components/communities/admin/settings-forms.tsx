"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/design/cn";
import { saveRulesAction, updateCommunityAction } from "@/app/actions/community-admin";
import type { JoinPolicy } from "@/lib/db/communities";
import { Field, fieldClass, JoinPolicyPicker, RulesEditor, TagsInput, type RuleDraft } from "./fields";

function useSave() {
  const [pending, start] = useTransition();
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  function run(fn: () => Promise<{ ok: boolean; error?: string }>, done = "Saved") {
    setNote(null);
    start(async () => {
      const res = await fn();
      setNote(res.ok ? { ok: true, text: done } : { ok: false, text: res.error ?? "That didn't work." });
    });
  }
  const noteEl = note && (
    <p role={note.ok ? "status" : "alert"} className={cn("t-meta inline-flex items-center gap-1", !note.ok && "text-error")}>
      {note.ok && <Check size={14} aria-hidden />}
      {note.text}
    </p>
  );
  return { pending, run, noteEl };
}

export function DetailsForm({
  slug,
  initial,
}: {
  slug: string;
  initial: { name: string; about: string; tags: string[]; joinPolicy: JoinPolicy };
}) {
  const router = useRouter();
  const [name, setName] = useState(initial.name);
  const [address, setAddress] = useState(slug);
  const [about, setAbout] = useState(initial.about);
  const [tags, setTags] = useState(initial.tags);
  const [policy, setPolicy] = useState(initial.joinPolicy);
  const { pending, run, noteEl } = useSave();

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const res = await updateCommunityAction(slug, { name, about, tags, joinPolicy: policy, slug: address });
          if (res.ok && res.slug !== slug) router.replace(`/boardrooms/${res.slug}/settings`);
          return res;
        });
      }}
    >
      <Field label="Name">
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} className={cn(fieldClass, "h-10")} />
      </Field>
      <Field label="Address" hint={`Its link: /boardrooms/${address}`}>
        <input value={address} onChange={(e) => setAddress(e.target.value.toLowerCase())} maxLength={40} className={cn(fieldClass, "h-10")} />
      </Field>
      <Field label="About">
        <textarea value={about} onChange={(e) => setAbout(e.target.value)} maxLength={500} rows={3} className={cn(fieldClass, "resize-y py-2")} />
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-body font-semibold">Tags</span>
        <TagsInput value={tags} onChange={setTags} />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-body font-semibold">Who can join</span>
        <JoinPolicyPicker value={policy} onChange={setPolicy} />
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>{pending ? "Saving" : "Save"}</Button>
        {noteEl}
      </div>
    </form>
  );
}

export function RulesForm({ slug, initial }: { slug: string; initial: RuleDraft[] }) {
  const [rules, setRules] = useState(initial);
  const { pending, run, noteEl } = useSave();
  return (
    <div className="flex flex-col gap-4">
      <RulesEditor value={rules} onChange={setRules} />
      <div className="flex items-center gap-3">
        <Button onClick={() => run(() => saveRulesAction(slug, rules))} disabled={pending}>
          {pending ? "Saving" : "Save rules"}
        </Button>
        {noteEl}
      </div>
    </div>
  );
}
