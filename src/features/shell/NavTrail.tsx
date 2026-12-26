"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";
import { notePop, recordArrival } from "./nav-trail";

const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Keeps the trail of visited pages (nav-trail.ts) that every back control reads. Draws nothing. */
export function NavTrail() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  useEffect(() => {
    window.addEventListener("popstate", notePop, true);
    return () => window.removeEventListener("popstate", notePop, true);
  }, []);
  useBeforePaint(() => recordArrival(query ? `${pathname}?${query}` : pathname), [pathname, query]);
  return null;
}
