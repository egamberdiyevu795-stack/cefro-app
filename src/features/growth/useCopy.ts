"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";

/** Copy text to the clipboard; when the clipboard is blocked, select the field so it can be copied by hand. */
export function useCopy(inputRef?: RefObject<HTMLInputElement | null>) {
  const [state, setState] = useState<"idle" | "copied" | "byHand">("idle");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  async function copy(text: string): Promise<boolean> {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      inputRef?.current?.select();
    }
    setState(ok ? "copied" : "byHand");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2500);
    return ok;
  }
  return { state, copy };
}

const noSubscribe = () => () => {};

/** This site's own address ("https://…"): empty on the server, the real one in the browser (so links are right on every domain). */
export function useOrigin(): string {
  return useSyncExternalStore(noSubscribe, () => window.location.origin, () => "");
}
