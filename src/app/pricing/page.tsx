import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { DemoLabel } from "@/components/ds";
import { FEATURE_FLAGS, PRICING_PAGE, allFlags, type FeatureFlags } from "@/config/features";
import { PRICING } from "@/config/pricing";
import { PRICING_COPY } from "@/content/copy/uz";
import { defaultPackageId, offerActive, offerEndDate, packageViews, telegramHref, userCode } from "@/domain/pricing/offer";
import { isMockQuery } from "@/features/demo/demo-mode";
import { PricingView } from "@/features/pricing/PricingView";
import { AppShell } from "@/features/shell/AppShell";
import { assertServerConfigured } from "@/server/config/boot-check";
import { findCurrentUserId } from "@/server/identity/current-user";
import { getMockAccess } from "@/server/pricing/mock-access";

export const metadata: Metadata = { title: "Narxlar" };

/*
 * The paywall (`/pricing`). Prices, names and the offer end date live only in src/config/pricing.ts and all wording only in
 * src/content/copy/uz.ts; the rules (which packages show, what is crossed out, the Telegram link) are the
 * pure functions in src/domain/pricing/offer.ts. Never rendered inside a lesson: it is reached from a mock start (a student
 * with 0 mocks), the result page's "Yana mock", and the footer's "Narxlar".
 *
 * Real page: asks who the student is (for the code in the Telegram link and the first-purchase rule).
 * `?mock=1` (mock mode): no account or database, the demo label, a demo user code. Mock mode only, to look at every state
 * on a Preview: `&purchased=1` (the first-purchase-only package hidden) and `&now=YYYY-MM-DD` (pretend it is that day, e.g. after the offer ends).
 */
export default async function PricingPage(props: PageProps<"/pricing">) {
  const query = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const mock = isMockQuery(query);
  // Prices hidden during the free test (PRICING_PAGE off): a real visit explains why CEFRO is free instead.
  if (!mock && !PRICING_PAGE) redirect("/nega-bepul");
  const flags: FeatureFlags = one(query.flags) === "off" ? allFlags(false) : FEATURE_FLAGS;

  let now = new Date().getTime();
  let purchased = false;
  let code = "demo";
  if (mock) {
    const day = one(query.now);
    if (day && /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day))) now = Date.parse(`${day}T12:00:00+05:00`);
    purchased = one(query.purchased) === "1";
  } else {
    await connection();
    assertServerConfigured();
    const userId = await findCurrentUserId();
    purchased = (await getMockAccess(userId)).hasPurchased;
    code = userCode(userId);
  }

  const packages = packageViews({ now, purchased });
  const end = offerEndDate();
  const offerPill = offerActive(now) && end ? PRICING_COPY.offerPill(end) : null;
  const hrefs = Object.fromEntries(packages.map((p) => [p.id, telegramHref(PRICING.botUsername, p.id, code)] as const));
  const configured = packages.every((p) => hrefs[p.id]);

  return (
    <AppShell flags={flags} account={mock ? "mock" : "real"} back={{ href: mock ? "/practice?mock=1" : "/practice", label: PRICING_COPY.back }}>
      {mock && (
        <div className="mx-auto mb-3 w-full max-w-2xl lg:max-w-4xl">
          <DemoLabel variant="lesson" className="bg-card" />
        </div>
      )}
      <PricingView
        packages={packages}
        offerPill={offerPill}
        hrefs={configured ? (hrefs as Record<string, string>) : null}
        initialId={defaultPackageId(packages) ?? ""}
      />
    </AppShell>
  );
}
