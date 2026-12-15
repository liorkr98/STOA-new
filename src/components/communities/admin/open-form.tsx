"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { RuleList } from "@/components/communities/join-button";
import { openCommunityAction } from "@/app/actions/community-admin";
import { slugFromName } from "@/lib/communities/slug";
import { STOA_RULES } from "@/lib/communities/rules";
import type { JoinPolicy } from "@/lib/db/communities";
import { cn } from "@/lib/design/cn";
import { Field, fieldClass, JoinPolicyPicker, RulesEditor, TagsInput, type RuleDraft } from "./fields";

export function OpenCommunityForm({ suggestedName }: { suggestedName: string }) {
  const router = useRouter();
  const [name, setName] = useState(suggestedName);
  const [about, setAbout] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [policy, setPolicy] = useState<JoinPolicy>("anyone");
  const [rules, setRules] = useState<RuleDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const slug = slugFromName(name);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await openCommunityAction({ name, about, tags, joinPolicy: policy, rules });
      if (res.ok) router.push(`/communities/${res.slug}`);
      else setError(res.error);
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-7">
      <Field label="Name" hint={slug ? `Its address: /communities/${slug}` : undefined}>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required className={cn(fieldClass, "h-10")} />
      </Field>
      <Field label="About" hint="What members can expect. Up to 500 characters.">
        <textarea value={about} onChange={(e) => setAbout(e.target.value)} maxLength={500} rows={3} className={cn(fieldClass, "resize-y py-2")} />
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-body font-semibold">Tags</span>
        <span className="t-meta">Your own words, so people can find you. Up to 5.</span>
        <TagsInput value={tags} onChange={setTags} />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-body font-semibold">Who can join</span>
        <JoinPolicyPicker value={policy} onChange={setPolicy} />
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-body font-semibold">Rules</span>
        <span className="t-meta">Stoa&apos;s four rules always come first. Add your own under them.</span>
        <div className="rounded-panel border border-border bg-surface p-4">
          <RuleList heading="Stoa's rules" rules={STOA_RULES} />
          <RulesEditor value={rules} onChange={setRules} />
        </div>
      </div>
      {error && <p role="alert" className="t-meta text-error">{error}</p>}
      <Button type="submit" variant="coral" size="lg" disabled={pending || name.trim().length < 2} className="self-start">
        {pending ? "Opening" : "Open my community"}
      </Button>
    </form>
  );
}
