import type { Profile } from "@/lib/types";
import type { ChatAuthor } from "@/lib/communities/chat";

export type { ChatAuthor };

export function toChatAuthor(p: Profile): ChatAuthor {
  return { id: p.id, name: p.display_name, handle: p.handle, avatarUrl: p.avatar_url };
}
