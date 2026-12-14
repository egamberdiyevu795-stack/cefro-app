"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon, PillButton, cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { PRICING_COPY as copy } from "@/content/copy/uz";

/**
 * Home: how many free days are left, and what that means (owner, 14 Dec: the trial line on Darslar alone was easy to miss
 * and "N kun qoldi" said too little). A pill under the top bar; a tap opens a short sheet: what is free and until when,
 * what happens after (lessons lock, progress stays), the price to continue, and "Darsni davom ettirish" as the main button
 * (the goal during the trial is the next lesson, not the payment). Before scripts load the pill is a plain link to /pricing.
 */
export function TrialPill({
  daysLeft,
  totalDays,
  until,
  price,
  planDays,
  mocks,
  lessonsHref,
  pricingHref,
}: {
  daysLeft: number;
  totalDays: number;
  /** The last free day, already worded ("20-dekabr"). */
  until: string;
  /** The plan's price, already worded ("19 000 so‘m"). */
  price: string;
  planDays: number;
  mocks: number;
  lessonsHref: string;
  pricingHref: string;
}) {
  const ready = useHydrated();
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const pillClass = cx(
    "inline-flex min-h-9 items-center gap-1.5 self-start rounded-full bg-good px-3.5 py-1.5 text-label font-medium text-fg",
    styles.FOCUS_RING,
  );
  const label = (
    <>
      <span aria-hidden="true">🎁</span>
      {copy.trialPill(daysLeft)}
      <Icon name="chevronRight" size={14} />
    </>
  );

  return (
    <>
      {ready ? (
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={pillClass} data-testid="trial-pill">
          {label}
        </button>
      ) : (
        <a href={pricingHref} className={pillClass} data-testid="trial-pill">
          {label}
        </a>
      )}
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-fg/30 sm:items-center" onClick={() => setOpen(false)} data-testid="trial-sheet">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-t-2xl bg-card p-5 pb-6 shadow-card sm:rounded-2xl"
          >
            <button
              ref={closeRef}
              type="button"
              onClick={() => setOpen(false)}
              aria-label={copy.trialSheetClose}
              className={cx("absolute right-3 top-3 flex size-10 items-center justify-center rounded-full text-fg-muted hover:bg-well", styles.FOCUS_RING)}
            >
              <Icon name="cross" size={18} />
            </button>
            <h2 id={titleId} className="pr-10 text-title font-medium tracking-[-0.01em] text-fg">
              {copy.trialSheetTitle(totalDays)}
            </h2>
            <ul className="mt-3 grid gap-2 text-body text-fg">
              <li>{copy.trialSheetOpen(until)}</li>
              <li>{copy.trialSheetAfter}</li>
              <li>{copy.trialSheetPrice(price, planDays, mocks)}</li>
            </ul>
            <div className="mt-5 flex flex-col gap-2">
              <PillButton href={lessonsHref} size="lg" className="w-full">
                {copy.trialSheetContinue}
              </PillButton>
              <a href={pricingHref} className={cx("mx-auto block min-h-9 px-2 py-2 text-label text-fg-muted underline underline-offset-4 hover:text-fg", styles.FOCUS_RING)}>
                {copy.trialSheetPrices}
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
