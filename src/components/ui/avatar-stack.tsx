import type React from "react";
import { Avatar } from "@/components/ui/avatar";

/**
 * A few faces overlapping, with a count after them. On hover or focus the
 * faces open up a little so the reader can see who is there. Each face
 * carries its own name for screen readers.
 */
export function AvatarStack({
  people,
  label,
  size = "sm",
}: {
  people: { id: string; name: string; avatarUrl?: string | null }[];
  label?: string;
  size?: "xs" | "sm" | "md";
}) {
  if (people.length === 0) return null;
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="avatar-stack">
        {people.map((p, i) => (
          <span key={p.id} style={{ "--i": i } as React.CSSProperties} className="inline-flex">
            <Avatar src={p.avatarUrl} name={p.name} size={size} />
          </span>
        ))}
      </span>
      {label ? <span className="t-meta">{label}</span> : null}
    </span>
  );
}
