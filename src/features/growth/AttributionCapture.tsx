"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import {
  ATTRIBUTION_COOKIE,
  ATTRIBUTION_DAYS,
  attributionFromParams,
  mergeAttribution,
  parseAttribution,
  serializeAttribution,
} from "@/domain/growth/attribution";
import { loadPostHog, registerSource } from "./events";

/**
 * Keeps where the visitor came from (share link, personal invite, UTM tags) in a first-party cookie for 30 days, so the server can
 * read it once at sign-up. Also starts PostHog (when it is on) so the first pageview carries the tags. Renders nothing.
 */
export function AttributionCapture() {
  const pathname = usePathname();
  useEffect(() => {
    void loadPostHog();
    const seen = attributionFromParams(new URLSearchParams(window.location.search));
    if (!seen) return;
    const cookie = document.cookie.split("; ").find((c) => c.startsWith(`${ATTRIBUTION_COOKIE}=`));
    const stored = parseAttribution(cookie?.slice(ATTRIBUTION_COOKIE.length + 1));
    const next = mergeAttribution(stored, seen);
    if (!next) return;
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${ATTRIBUTION_COOKIE}=${serializeAttribution(next)}; Max-Age=${ATTRIBUTION_DAYS * 86400}; Path=/; SameSite=Lax${secure}`;
    registerSource({ ...(next.link && { share_link: next.link }), ...(next.ref && { invited: "yes" }) });
  }, [pathname]);
  return null;
}
