import * as Sentry from "@sentry/nextjs";
import { sentryBeforeSend } from "@/lib/sentry/before-send";

const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN ?? process.env.SENTRY_DSN;

Sentry.init({
  dsn,
  enabled: Boolean(dsn),
  tracesSampleRate: process.env.NODE_ENV === "development" ? 1.0 : 0.1,
  replaysSessionSampleRate: 0.05,
  replaysOnErrorSampleRate: 1.0,
  beforeSend: sentryBeforeSend,
});

// Session replay is a large extra download. Error capture stays on the first
// paint; the replay integration arrives after the page is idle, in production
// only, and only when a DSN is configured.
if (typeof window !== "undefined" && dsn && process.env.NODE_ENV === "production") {
  const armReplay = () => {
    void import("@sentry/replay").then(({ replayIntegration }) => {
      Sentry.addIntegration(replayIntegration());
    });
  };
  window.requestIdleCallback(armReplay, { timeout: 4000 });
}

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
