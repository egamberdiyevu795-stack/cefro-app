import type { Metadata } from "next";
import { connection } from "next/server";
import { DemoLabel } from "@/components/ds";
import { FEATURE_FLAGS, allFlags, type FeatureFlags } from "@/config/features";
import { LESSONS_FREE, MOCK_PACKS, PLAN, PRICING } from "@/config/pricing";
import { pricingSource, tashkentDay, telegramHref, userCode } from "@/domain/pricing/offer";
import { isMockQuery } from "@/features/demo/demo-mode";
import { PricingView, type PricingReason, type PricingStatus } from "@/features/pricing/PricingView";
import { AppShell } from "@/features/shell/AppShell";
import { accessSummary } from "@/server/access/access-store";
import { lessonAccessFor } from "@/server/access/plan";
import { assertServerConfigured } from "@/server/config/boot-check";
import { findCurrentUserId } from "@/server/identity/current-user";

export const metadata: Metadata = { title: LESSONS_FREE ? "Narxlar" : "Obuna" };

const REASONS: readonly PricingReason[] = ["darslar", "mock", "balans"];

/*
 * The plan screen (`/pricing`, owner decisions 11 Dec 2026). The price and what the plan includes live only in
 * src/config/pricing.ts, the wording in src/content/copy/uz.ts. Reached from a locked lesson (`?sabab=darslar`, the 10 free
 * days are over), a mock start with no mock left (`?sabab=mock`), a locked practice answer (`?sabab=balans`), the result
 * page's "Yana mock" (`?manba=mock-natija`), the lessons banner (`?manba=darslar-banner`), the profile (`?manba=profil`) and the
 * footer's "Narxlar" (`?manba=footer`); the buy button's analytics event carries that source. The buy button opens the CEFRO bot with the plan and the student's code;
 * the owner approves the payment in the bot, which opens the plan (server/telegram/bot.ts).
 *
 * `?mock=1` (mock mode): no account or database, the demo label. To look at every state on a Preview: `&sabab=darslar|mock|balans`,
 * `&holat=trial|plan` (the grey status line) and `&mehmon=1` (not signed in: "Hisob ochish").
 */
export default async function PricingPage(props: PageProps<"/pricing">) {
  const query = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const mock = isMockQuery(query);
  const flags: FeatureFlags = one(query.flags) === "off" ? allFlags(false) : FEATURE_FLAGS;
  const rawReason = one(query.sabab);
  // An old link to "your free days are over" while every lesson is free: no reason is shown, it would be untrue.
  const reason = REASONS.find((r) => r === rawReason && !(r === "darslar" && LESSONS_FREE)) ?? null;
  const manba = one(query.manba);
  const source = pricingSource(reason, manba);
  const backTo = reason === "darslar" ? "/lessons" : "/practice";

  let status: PricingStatus = null;
  let code = "demo";
  let registered = true;
  /** Never had a mock: "Mock qolmadi" (none left) would be wrong. */
  let firstMock = false;
  if (mock) {
    const holat = one(query.holat);
    if (holat === "trial") status = { kind: "trial", daysLeft: 7 };
    if (holat === "plan") status = { kind: "plan", until: { day: 10, month: 1 } };
    registered = one(query.mehmon) !== "1";
  } else {
    await connection();
    assertServerConfigured();
    const userId = await findCurrentUserId();
    code = userCode(userId);
    const summary = userId ? await accessSummary(userId) : null;
    registered = summary?.registered ?? false;
    firstMock = (summary?.mocksStarted ?? 0) === 0;
    const access = await lessonAccessFor(userId);
    if (access.kind === "trial") status = { kind: "trial", daysLeft: access.daysLeft };
    if (access.kind === "plan") status = { kind: "plan", until: tashkentDay(access.until) };
  }

  // Sign-up comes back here with the same reason and source, so the buy click after it is still attributed.
  const back = new URLSearchParams();
  if (reason) back.set("sabab", reason);
  else if (source !== "direct" && manba) back.set("manba", manba);
  const here = `/pricing${back.toString() ? `?${back}` : ""}`;
  const signUpHref = registered ? null : mock ? "/register?mock=1" : `/register?next=${encodeURIComponent(here)}`;

  return (
    <AppShell flags={flags} account={mock ? "mock" : "real"} back={{ href: mock ? `${backTo}?mock=1` : backTo, label: reason === "darslar" ? "Darslar" : "Mashq" }} activeHref={backTo}>
      {mock && (
        <DemoLabel variant="lesson" className="mb-3 bg-card" />
      )}
      <PricingView
        plan={PLAN}
        sellPlan
        mockPacks={MOCK_PACKS}
        reason={reason}
        firstMock={firstMock}
        source={source}
        status={status}
        href={telegramHref(PRICING.botUsername, PLAN.id, code)}
        mockHrefs={MOCK_PACKS.map((pack) => telegramHref(PRICING.botUsername, pack.id, code))}
        signUpHref={signUpHref}
      />
    </AppShell>
  );
}
