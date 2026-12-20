"use client";

import { useEffect, useState } from "react";
import { marketSession, sessionLabel, type MarketSession as Session } from "@/lib/markets/session";

/**
 * "US market open, closes in 2h 14m" beside the Markets date. Worked out in
 * the reader's browser from the exchange calendar, so it needs no data call;
 * it renders nothing until mounted, which keeps the server and the browser
 * from disagreeing about the time.
 */
export function MarketSessionLabel() {
  const [state, setState] = useState<{ session: Session; at: Date } | null>(null);

  useEffect(() => {
    const tick = () => {
      const at = new Date();
      setState({ session: marketSession(at), at });
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, []);

  if (!state) return null;
  return (
    <span className="markets-session">
      <span className={state.session.open ? "markets-session-dot is-open" : "markets-session-dot"} aria-hidden />
      {sessionLabel(state.session, state.at)}
    </span>
  );
}
