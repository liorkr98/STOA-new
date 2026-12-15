"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { leaveCommunityAction } from "@/app/actions/communities";

export function LeaveButton({ slug }: { slug: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await leaveCommunityAction(slug);
          router.refresh();
        })
      }
    >
      {pending ? "Leaving" : "Leave"}
    </Button>
  );
}
