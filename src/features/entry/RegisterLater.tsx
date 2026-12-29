"use client";

import { PillButton } from "@/components/ds";
import { growthEvent } from "@/features/growth/events";

/** "Keyinroq" on the sign-up page: Home without an account (Umid, 29 Dec: a button that is easy to see, not a small link). */
export function RegisterLater({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <PillButton href={href} variant="light" size="lg" className="w-full" onClick={() => growthEvent("register_later")}>
      {children}
    </PillButton>
  );
}
