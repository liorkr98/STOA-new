"use client";

import { useState, useTransition } from "react";
import { reportAction } from "@/app/actions/community-admin";

/** A quiet "Report" under someone else's reply or live message: it goes to the Boardroom's moderators. */
export function ReportButton({ messageId, communityId }: { messageId: string; communityId: string }) {
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  if (done) return <span className="text-ticker text-text-mute">Reported</span>;
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await reportAction({ messageId, communityId, sentTo: "community" });
          if (res.ok) setDone(true);
        })
      }
      className="focus-ring rounded-button text-ticker text-text-mute hover:text-text"
    >
      Report
    </button>
  );
}
