"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isStandaloneDisplay } from "@/lib/pwa/display";

/**
 * Home-screen apps installed before 2026-12-21 still launch at `/feed`, the old
 * start address: iOS keeps the address it was given at install. Today is the
 * home now, so a launch that lands on the bare Feed, with nothing before it in
 * the app's history, moves on to Today. Any other visit to the Feed stays.
 */
export function LaunchToToday() {
  const router = useRouter();
  useEffect(() => {
    if (!isStandaloneDisplay()) return;
    if (window.location.pathname !== "/feed" || window.location.search) return;
    if (window.history.length > 1 || document.referrer) return;
    router.replace("/home");
  }, [router]);
  return null;
}
