"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PRICING_PAGE } from "@/config/features";
import { PRICING_COPY } from "@/content/copy/uz";

/** The exam laptop (T7) has no link out at all: a student at the shared laptop must have nothing to follow (docs/teacher-plan.md, section 11). */
const EXAM_LAPTOP_PAGE = /^\/teacher\/classes\/[^/]+\/exam\/[^/]+\/laptop\/?$/;
/** Never inside a lesson: no "Narxlar" link on the lesson player or the lesson flow. */
const LESSON_PAGE = /^\/(lessons\/|learn(\/|$))/;
const CLASSES = "inline-flex min-h-11 items-center px-3 underline underline-offset-2 hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2";

/** Mock mode (`?mock=1`): every link keeps it, like every other link of the app (docs/design-system.md), so a demo never leaves demo mode. */
function FooterLinks({ pricing, pricingOn }: { pricing: boolean; pricingOn: boolean }) {
  const mock = useSearchParams().get("mock") === "1";
  return <Links mock={mock} pricing={pricing && (pricingOn || mock)} />;
}

function Links({ mock, pricing }: { mock: boolean; pricing: boolean }) {
  return (
    <>
      {pricing && (
        <Link href={mock ? "/pricing?mock=1" : "/pricing"} className={CLASSES}>
          {PRICING_COPY.pricingLink}
        </Link>
      )}
      <Link href={mock ? "/credits?mock=1" : "/credits"} className={CLASSES}>
        Mualliflik
      </Link>
      {/* Help (domain/access.ts): /support opens the owner's support Telegram (mock mode: the default one). */}
      <a href={mock ? "/support?mock=1" : "/support"} className={CLASSES} data-testid="footer-support">
        Yordam (Telegram)
      </a>
    </>
  );
}

/**
 * The quiet footer on every page: a small "Narxlar" link (the paywall; not inside a lesson), "Mualliflik" (the voice attribution
 * CC BY 4.0 asks for) and "Yordam (Telegram)". No button. It is left out of the exam laptop page only. It sits below the page's
 * own full-height frame, so it never competes with a screen. The query is read inside a Suspense boundary, so statically built
 * pages stay static; until it is read the plain links show.
 */
export function SiteFooter({ pricingOn = PRICING_PAGE }: { pricingOn?: boolean }) {
  const pathname = usePathname();
  if (EXAM_LAPTOP_PAGE.test(pathname)) return null;
  // `pricingOn`: the PRICING_PAGE switch (config/features.ts). Mock mode shows the link anyway.
  const pricing = !LESSON_PAGE.test(pathname);
  return (
    <footer className="bg-page px-4 pb-6 pt-2 text-center font-ui text-caption text-fg-muted">
      <Suspense fallback={<Links mock={false} pricing={pricing && pricingOn} />}>
        <FooterLinks pricing={pricing} pricingOn={pricingOn} />
      </Suspense>
    </footer>
  );
}
