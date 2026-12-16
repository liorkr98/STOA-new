"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { Swap } from "@/components/motion/swap";

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className={buttonClass("ghost", "sm")}
    >
      <Swap value={copied} kind="icon">
        {copied ? <Check size={14} /> : <Copy size={14} />}
      </Swap>
      <Swap value={copied}>{copied ? "Copied" : label}</Swap>
    </button>
  );
}
