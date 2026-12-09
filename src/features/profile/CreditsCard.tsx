import { Card, CardHeader, PillButton, StatRow } from "@/components/ds";
import { CREDITS_COPY as copy, PRICING_COPY } from "@/content/copy/uz";
import { leftLabel, type Left } from "@/domain/access";

/**
 * The Account page's credits section (domain/credits.ts): the user code the student sends on Telegram (the buy link
 * carries it too, and the owner types it on /admin to add mocks), the mock balance and the retry balance, and a quiet
 * link to the prices. Balances are null while credits are off (ACCESS_LIMITS): then only the code shows.
 */
export function CreditsCard({
  userCode,
  mocksLeft,
  retriesLeft,
  pricingHref,
}: {
  userCode: string;
  mocksLeft: Left | null;
  retriesLeft: Left | null;
  /** Null: prices are hidden (PRICING_PAGE off), so no "Narxlar" button. */
  pricingHref: string | null;
}) {
  return (
    <Card aria-labelledby="credits-title" data-testid="credits-card">
      <CardHeader id="credits-title" title={copy.profileTitle} />
      <p className="text-label text-fg-muted">{copy.userCodeLabel}</p>
      <p className="mt-1 select-all font-mono text-title font-medium tracking-[0.08em] text-fg" data-testid="user-code">
        {userCode}
      </p>
      <p className="mt-1 text-label text-fg-muted">{copy.userCodeHelp}</p>
      {mocksLeft !== null && retriesLeft !== null && (
        <dl className="mt-3">
          <StatRow label={copy.mocksLabel} value={leftLabel(mocksLeft)} />
          <StatRow label={copy.retriesLabel} value={leftLabel(retriesLeft)} />
        </dl>
      )}
      {pricingHref && (
        <div className="mt-4">
          <PillButton href={pricingHref} variant="quiet">
            {PRICING_COPY.pricingLink}
          </PillButton>
        </div>
      )}
    </Card>
  );
}
