"use client";

import { useEffect, useState } from "react";
import { PillAction } from "@/components/ds";

/**
 * "To’xtatish" of a take in a lesson. A phone can need up to two seconds to close its listening (speech.ts, STOP_GRACE_MS):
 * the button answers the tap at once, so nobody taps it again and again (26 Dec, PostHog: the most repeated tap in the app, one
 * student 18 times). It is drawn only while something records, so it goes by itself when the take has ended.
 */
export function StopButton({ onStop, size = "md", variant, className, testId, disabled = false, children = "To’xtatish" }: { onStop: () => void; size?: "md" | "lg"; variant?: "primary" | "quiet" | "light"; className?: string; testId: string; disabled?: boolean; /** The words on it, where it ends a sentence and not a take ("Tayyor"). */ children?: string }) {
  const [stopping, setStopping] = useState(false);
  // Whatever goes wrong, the student can always try again.
  useEffect(() => {
    if (!stopping) return;
    const timer = window.setTimeout(() => setStopping(false), 6000);
    return () => window.clearTimeout(timer);
  }, [stopping]);
  return (
    <PillAction
      size={size}
      variant={variant}
      icon={stopping ? undefined : "stop"}
      disabled={disabled || stopping}
      className={className}
      testId={testId}
      onClick={() => {
        setStopping(true);
        onStop();
      }}
    >
      {stopping ? "Bir lahza…" : children}
    </PillAction>
  );
}
