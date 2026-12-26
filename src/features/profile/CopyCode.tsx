"use client";

import { Icon, cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { ACCOUNT_COPY as copy } from "@/content/copy/account";
import { useCopy } from "@/features/growth/useCopy";

/**
 * One tap copies the user code (before, the student had to press and hold it). The icon turns into a tick for a moment;
 * when the browser refuses the clipboard, a line under the code says to copy it by hand.
 */
export function CopyCode({ code }: { code: string }) {
  const ready = useHydrated();
  const { state, copy: copyText } = useCopy();
  const copied = state === "copied";
  return (
    <>
      <button
        type="button"
        disabled={!ready}
        onClick={() => void copyText(code)}
        aria-label={copy.copyCode}
        data-testid="copy-user-code"
        className={cx("inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-well text-fg-muted transition-colors hover:bg-line hover:text-fg", styles.FOCUS_RING)}
      >
        {copied ? <Icon name="check" size={20} className="check-pop text-accent" /> : <Icon name="copy" size={20} />}
        <span role="status" className="sr-only">
          {copied ? copy.copied : ""}
        </span>
      </button>
      {state === "byHand" && (
        <p role="status" className="basis-full text-label text-fg">
          {copy.copyByHand}
        </p>
      )}
    </>
  );
}
