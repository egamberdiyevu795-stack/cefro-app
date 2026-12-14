"use client";

import { onPostHog } from "@/features/growth/posthog-client";
import { Card, Icon, PillAction, PillButton } from "@/components/ds";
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
  mockPack,
  reason,
  source,
  status,
  href,
  mockHref,
  signUpHref,
}: {
  plan: PricingPlan;
  /** One mock on its own (config/pricing.ts MOCK_PACK). */
  mockPack: PricingPlan;
  /** The Telegram link for one mock, or null while the bot is not configured. */
  mockHref: string | null;
  reason: PricingReason | null;
  /** Which screen or link brought the student here (analytics only). */
  source: PricingSource;
  status: PricingStatus;
  /** The Telegram link with the plan and the user code, or null while the bot is not configured. */
  href: string | null;
  /** Set when the visitor has no account: the black button signs up first and comes back here. */
  signUpHref: string | null;
}) {
  const why = reason ? copy.reasons[reason] : null;
  // Out of mocks (`?sabab=mock`): the single mock comes first and gets the black button; otherwise it sits under the plan.
  const mockFirst = reason === "mock";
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
      <p className="text-label text-fg-muted">{copy.mockTitle}</p>
      <h2 id="mock-title" className="mt-1 text-title font-medium text-fg">
        {copy.mockName}
      </h2>
      <p className="mt-2 text-heading font-semibold text-fg" data-testid="mock-price">
        {copy.somAmount(formatSom(mockPack.price))}
      </p>
      <ul className="mt-3 grid gap-2">
        {copy.mockBenefits.map((item) => (
          <li key={item} className="flex items-start gap-2.5 text-body text-fg">
            <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-good text-fg">
              <Icon name="check" size={12} />
            </span>
            {item}
          </li>
        ))}
      </ul>
      <div className="mt-5 flex flex-col gap-2">
        {signUpHref ? (
          <PillButton href={signUpHref} size="lg" variant={mockFirst ? "primary" : "quiet"} className="w-full">
            {copy.signUp}
          </PillButton>
        ) : mockHref ? (
          <PillButton href={mockHref} size="lg" variant={mockFirst ? "primary" : "quiet"} className="w-full" onClick={buyClick(mockPack)}>
            {copy.mockBuy}
          </PillButton>
        ) : (
          <PillAction size="lg" disabled variant="quiet" className="w-full">
            {copy.mockBuy}
          </PillAction>
        )}
        <p className="text-label text-fg-muted">{copy.mockNote}</p>
        <p className="text-caption text-fg-subtle" data-testid="mock-founder-note">
          {copy.mockFounderNote}
        </p>
      </div>
    </Card>
  );
  return (
    <div className="mx-auto grid w-full max-w-2xl gap-4" data-testid="pricing">
      {why && (
        <div role="status" className="rounded-card bg-well p-4" data-testid="pricing-reason" data-reason={reason}>
          <p className="text-title font-medium text-fg">{why.title}</p>
          <p className="mt-1 text-body text-fg">{why.text}</p>
        </div>
      )}

      {/* Reading order follows what is shown first (screen readers too), so the card moves in the markup, not with CSS. */}
      {mockFirst && mockCard}

      <Card aria-labelledby="plan-title" data-testid="plan">
        <h1 id="plan-title" className="text-heading font-medium tracking-[-0.01em] text-fg">
          {copy.title}
        </h1>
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
              <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-good text-fg">
                <Icon name="check" size={12} />
              </span>
              {item}
            </li>
          ))}
        </ul>

        <div className="mt-6 flex flex-col gap-2">
          {signUpHref ? (
            <>
              <PillButton href={signUpHref} size="lg" variant={mockFirst ? "quiet" : "primary"} className="w-full">
                {copy.signUp}
              </PillButton>
              <p className="text-label text-fg-muted" data-testid="signup-note">
                {copy.signUpNote}
              </p>
            </>
          ) : href ? (
            <PillButton href={href} size="lg" variant={mockFirst ? "quiet" : "primary"} className="w-full" onClick={buyClick(plan)}>
              {copy.buy}
            </PillButton>
          ) : (
            <>
              <PillAction size="lg" disabled testId="buy-button" className="w-full">
                {copy.buy}
              </PillAction>
              <p className="text-label text-fg-muted" data-testid="buy-note">
                {copy.buyUnavailable}
              </p>
            </>
          )}
        </div>
      </Card>

      {!mockFirst && mockCard}

      <Card aria-labelledby="steps-title">
        <h2 id="steps-title" className="text-title font-medium text-fg">
          {copy.stepsTitle}
        </h2>
        <ol className="mt-3 grid gap-2">
          {copy.steps.map((step, i) => (
            <li key={step} className="flex items-start gap-2.5 text-body text-fg">
              <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-well text-label font-medium text-fg">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      </Card>

      <Card aria-labelledby="result-title">
        <h2 id="result-title" className="text-title font-medium text-fg">
          {copy.resultTitle}
        </h2>
        <ResultCarousel slides={copy.resultImages} caption={copy.resultCaption} dotLabel={copy.resultDot} />
      </Card>
    </div>
  );
}
