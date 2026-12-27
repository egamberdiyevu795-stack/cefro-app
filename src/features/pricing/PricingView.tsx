"use client";

import { useState } from "react";
import { onPostHog } from "@/features/growth/posthog-client";
import { Card, Icon, PillAction, PillButton, RollingNumber, PageTitle, CardHeader } from "@/components/ds";
import type { PricingPlan } from "@/config/pricing";
import { PRICING_COPY as copy } from "@/content/copy/uz";
import { formatSom, planEventProperties, type PricingSource } from "@/domain/pricing/offer";
import { ResultCarousel } from "./ResultCarousel";

export type PricingReason = keyof typeof copy.reasons;
export type PricingStatus = { kind: "trial"; daysLeft: number } | { kind: "plan"; until: { day: number; month: number } } | null;

/**
 * The plan screen (owner, 11 Dec 2026): why the student is here (the 10 free days ended, no mock left, no answer left),
 * the one plan with its price and what it includes, how buying works, and ONE black button that opens the CEFRO bot with
 * the request. Not signed in: the black button is "Hisob ochish" instead (the plan is given to an account). Everything that
 * depends on the clock, the account or the bot is decided on the server and passed in, so the first paint is the final one.
 */
export function PricingView({
  plan,
  sellPlan,
  mockPacks,
  reason,
  firstMock = false,
  source,
  status,
  href,
  mockHrefs,
  signUpHref,
}: {
  plan: PricingPlan;
  /** False: only the mocks are sold, and no text asks for the plan. */
  sellPlan: boolean;
  /** Mocks on their own, 1 to 5 (config/pricing.ts MOCK_PACKS), and each one's Telegram link (null: bot not configured). */
  mockPacks: readonly PricingPlan[];
  mockHrefs: readonly (string | null)[];
  reason: PricingReason | null;
  /** The student never had a mock (not "none left"). */
  firstMock?: boolean;
  /** Which screen or link brought the student here (analytics only). */
  source: PricingSource;
  status: PricingStatus;
  /** The Telegram link with the plan and the user code, or null while the bot is not configured. */
  href: string | null;
  /** Set when the visitor has no account: the black button signs up first and comes back here. */
  signUpHref: string | null;
}) {
  const why = reason && (sellPlan || reason !== "darslar") ? copy.reasons[reason] : null;
  // Out of mocks (`?sabab=mock`): the single mock comes first and gets the black button; otherwise it sits under the plan.
  const mockFirst = reason === "mock" || !sellPlan;
  const [count, setCount] = useState(1);
  const mockPack = mockPacks[count - 1] ?? mockPacks[0];
  const mockHref = mockHrefs[count - 1] ?? null;
  const planCheaper = sellPlan && mockPack.price >= plan.price;
  const buyClick = (product: PricingPlan) => () => {
    // Kept on /admin/payments before Telegram opens (keepalive: the page may be left at once).
    void fetch("/api/account/purchase-request", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason, packageId: product.id }),
      keepalive: true,
    }).catch(() => undefined);
    onPostHog((posthog) => posthog.capture("package_purchase_clicked", { ...planEventProperties(product), reason, source }));
  };
  const mockCard = (
    <Card aria-labelledby="mock-title" data-testid="mock-pack">
      {sellPlan && <p className="text-label text-fg-muted">{copy.mockTitle}</p>}
      {sellPlan ? (
        <h2 id="mock-title" className="mt-1 text-title font-medium tracking-[-0.01em] text-fg">
          {copy.mockName}
        </h2>
      ) : (
        // The plan's own h1 is not on the page then.
        <PageTitle id="mock-title">{copy.mockName}</PageTitle>
      )}
      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-body font-medium text-fg" id="mock-count-label">
          {copy.mockCount}
        </p>
        <div role="group" aria-labelledby="mock-count-label" className="flex items-center rounded-full bg-well p-1" data-testid="mock-count">
          <button
            type="button"
            onClick={() => setCount((n) => Math.max(1, n - 1))}
            disabled={count <= 1}
            aria-label={copy.mockCountLess}
            data-testid="mock-count-less"
            className="flex size-11 items-center justify-center rounded-full text-fg transition-colors hover:bg-card disabled:text-fg-subtle disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span aria-hidden="true" className="text-title leading-none">−</span>
          </button>
          <output aria-live="polite" className="w-8 text-center text-title font-semibold tabular-nums text-fg" data-testid="mock-count-value">
            <RollingNumber value={String(count)} />
          </output>
          <button
            type="button"
            onClick={() => setCount((n) => Math.min(mockPacks.length, n + 1))}
            disabled={count >= mockPacks.length}
            aria-label={copy.mockCountMore}
            data-testid="mock-count-more"
            className="flex size-11 items-center justify-center rounded-full text-fg transition-colors hover:bg-card disabled:text-fg-subtle disabled:hover:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span aria-hidden="true" className="text-title leading-none">+</span>
          </button>
        </div>
      </div>
      <p className="mt-2 text-heading font-semibold text-fg" data-testid="mock-price">
        <RollingNumber value={copy.somAmount(formatSom(mockPack.price))} />
      </p>
      {planCheaper && (
        <p role="status" className="mt-2 rounded-tile bg-well px-3 py-2 text-label text-fg" data-testid="mock-plan-hint">
          {copy.mockPlanHint(count, formatSom(mockPack.price), formatSom(plan.price), plan.mocks, plan.checks)}
        </p>
      )}
      <ul className="mt-3 grid gap-2">
        {copy.mockBenefits.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-body text-fg">
            <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-white">
              <Icon name="check" size={12} />
            </span>
            {item}
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-col gap-2">
        {signUpHref ? (
          <PillButton href={signUpHref} size="lg" variant={mockFirst ? "primary" : "quiet"} className="w-full sm:w-auto sm:self-start">
            {copy.signUp}
          </PillButton>
        ) : mockHref ? (
          <PillButton href={mockHref} size="lg" variant={mockFirst ? "primary" : "quiet"} className="w-full sm:w-auto sm:self-start" onClick={buyClick(mockPack)}>
            {copy.mockBuy(count)}
          </PillButton>
        ) : (
          <PillAction size="lg" disabled variant="quiet" className="w-full sm:w-auto sm:self-start">
            {copy.mockBuy(count)}
          </PillAction>
        )}
        {sellPlan && <p className="text-label text-fg-muted">{copy.mockNote(count)}</p>}
        <p className="text-caption text-fg-subtle" data-testid="mock-founder-note">
          {copy.mockFounderNote}
        </p>
      </div>
    </Card>
  );
  return (
    <div className="grid w-full gap-4 lg:grid-cols-2 lg:items-start" data-testid="pricing">
      {why && (
        <div role="status" className="rounded-card bg-well p-5 sm:px-6 lg:col-span-2" data-testid="pricing-reason" data-reason={reason}>
          <p className="text-title font-medium text-fg">{firstMock && reason === "mock" ? copy.reasons.mock.firstTitle : why.title}</p>
          {sellPlan && <p className="mt-1 text-body text-fg">{why.text}</p>}
        </div>
      )}

      {/* Reading order follows what is shown first (screen readers too), so the card moves in the markup, not with CSS. */}
      {mockFirst && mockCard}

      {sellPlan && (
      <Card aria-labelledby="plan-title" data-testid="plan">
        <PageTitle id="plan-title">
          {copy.title}
        </PageTitle>
        <p className="mt-1 text-lead text-fg-muted">{copy.subtitle}</p>
        {status && (
          <p className="mt-3 inline-flex rounded-full bg-well px-3 py-1 text-label font-medium text-fg" data-testid="plan-status">
            {status.kind === "trial" ? copy.trialLeft(status.daysLeft) : copy.planActive(status.until)}
          </p>
        )}
        <p className="mt-4 flex items-baseline gap-2" data-testid="plan-price">
          <span className="text-heading font-semibold text-fg">{copy.somAmount(formatSom(plan.price))}</span>
          <span className="text-body text-fg-muted">/ {copy.forDays(plan.days)}</span>
        </p>
        <h2 className="mt-5 text-title font-medium text-fg">{copy.includesTitle}</h2>
        <ul className="mt-3 grid gap-2">
          {copy.includes(plan).map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-body text-fg">
              <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                <Icon name="check" size={12} />
              </span>
              {item}
            </li>
          ))}
        </ul>

        <p className="mt-4 text-label text-fg-muted" data-testid="plan-ends">
          {copy.planEnds(plan.days)}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          {signUpHref ? (
            <>
              <PillButton href={signUpHref} size="lg" variant={mockFirst ? "quiet" : "primary"} className="w-full sm:w-auto sm:self-start">
                {copy.signUp}
              </PillButton>
              <p className="text-label text-fg-muted" data-testid="signup-note">
                {copy.signUpNote}
              </p>
            </>
          ) : href ? (
            <PillButton href={href} size="lg" variant={mockFirst ? "quiet" : "primary"} className="w-full sm:w-auto sm:self-start" onClick={buyClick(plan)}>
              {copy.buy}
            </PillButton>
          ) : (
            <>
              <PillAction size="lg" disabled testId="buy-button" className="w-full sm:w-auto sm:self-start">
                {copy.buy}
              </PillAction>
              <p className="text-label text-fg-muted" data-testid="buy-note">
                {copy.buyUnavailable}
              </p>
            </>
          )}
        </div>
      </Card>
      )}

      {!mockFirst && mockCard}

      <Card aria-labelledby="steps-title">
        <CardHeader id="steps-title" title={copy.stepsTitle} />
        <ol className="grid gap-2">
          {(sellPlan ? copy.steps : copy.mockSteps).map((step, i) => (
            <li key={step} className="flex items-start gap-2.5 text-body text-fg">
              <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-well text-label font-medium text-fg">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </Card>

      <Card aria-labelledby="result-title" className="lg:col-span-2">
        <CardHeader id="result-title" title={copy.resultTitle} />
        <ResultCarousel slides={copy.resultImages} caption={copy.resultCaption} dotLabel={copy.resultDot} />
      </Card>
    </div>
  );
}
