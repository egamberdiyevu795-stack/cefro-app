"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { Icon } from "@/components/ds";
import { PLACEHOLDER_COPY } from "@/content/lesson-flow/placeholder-copy";
import { track } from "@/features/speaking-practice/lib/analytics";

/**
 * Item 36: one small copy icon at the right of a notebook or answer card's title (44×44 px tap area). It copies plain text
 * (the part and card first, then the English text) and a 2-second toast confirms. If the clipboard is blocked, the text is
 * selected and the toast says to copy it by hand. No share button. Taps are logged.
 */
export function CopyButton({ text, name, selectRef }: { text: string; name: string; selectRef?: RefObject<HTMLElement | null> }) {
  const [toast, setToast] = useState<"copied" | "byHand" | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const show = (kind: "copied" | "byHand") => {
    setToast(kind);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(null), 2000);
  };
  async function copy() {
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      ok = false;
    }
    if (!ok && selectRef?.current) {
      const range = document.createRange();
      range.selectNodeContents(selectRef.current);
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
    }
    track("copy_tapped", { properties: { card: name, ok } });
    show(ok ? "copied" : "byHand");
  }
  return (
    <>
      <button
        type="button"
        onClick={copy}
        data-testid="copy-button"
        data-card={name}
        className="-mr-2 -mt-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-muted hover:bg-well hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {toast === "copied" ? <Icon name="check" size={20} className="check-pop text-accent" /> : <Icon name="copy" size={20} />}
        <span className="sr-only">{PLACEHOLDER_COPY.copyLabel}</span>
      </button>
      {toast && (
        <div role="status" data-testid="copy-toast" className="fixed inset-x-4 bottom-24 z-[70] mx-auto w-fit max-w-[90%] rounded-full bg-fg px-4 py-2 text-label text-bg shadow-card">
          {toast === "copied" ? PLACEHOLDER_COPY.copied : PLACEHOLDER_COPY.copyByHand}
        </div>
      )}
    </>
  );
}
