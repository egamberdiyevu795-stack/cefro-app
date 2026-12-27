import { Card, CardHeader, PillButton, StatRow } from "@/components/ds";
import { ACCOUNT_COPY } from "@/content/copy/account";
import { LESSONS_FREE } from "@/config/pricing";
import { CREDITS_COPY as copy, PRICING_COPY } from "@/content/copy/uz";
import { leftLabel, type Left } from "@/domain/access";
import { CopyCode } from "./CopyCode";

/**
 * The Account page's credits section (domain/credits.ts): the user code the student sends on Telegram (the buy link
 * carries it too, and the owner types it on /admin to add mocks), the mock balance and the retry balance, and a quiet
 * link to the prices. While every lesson is free (LESSONS_FREE) the card says so. Balances are null while credits are off (ACCESS_LIMITS): then only the code shows.
 */
export function CreditsCard({
  userCode,
  mocksLeft,
  retriesLeft,
  plan = null,
  pricingHref,
}: {
  userCode: string;
  mocksLeft: Left | null;
  retriesLeft: Left | null;
  /** The running subscription: its AI checks left, and the day it ends ("26.01.27"). */
  plan?: { checksLeft: number; until: string } | null;
  pricingHref: string;
}) {
  return (
    <Card aria-labelledby="credits-title" data-testid="credits-card">
      <CardHeader
        id="credits-title"
        title={ACCOUNT_COPY.planTitle}
        action={
          <PillButton href={pricingHref} variant="quiet">
            {PRICING_COPY.pricingLink}
          </PillButton>
        }
      />
      {(LESSONS_FREE || (mocksLeft !== null && retriesLeft !== null)) && (
        <dl className="mb-4 border-b border-line pb-4">
          {LESSONS_FREE && <StatRow label={ACCOUNT_COPY.lessons} value={ACCOUNT_COPY.lessonsFree} />}
          {plan && <StatRow label={copy.planLabel} value={plan.until} />}
          {plan && <StatRow label={copy.checksLabel} value={leftLabel(plan.checksLeft)} />}
          {mocksLeft !== null && <StatRow label={copy.mocksLabel} value={leftLabel(mocksLeft)} />}
          {retriesLeft !== null && <StatRow label={copy.retriesLabel} value={leftLabel(retriesLeft)} />}
        </dl>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="text-caption text-fg-muted">{copy.userCodeLabel}</p>
          <p className="mt-0.5 select-all font-mono text-title font-medium tracking-[0.08em] text-fg" data-testid="user-code">
            {userCode}
          </p>
        </div>
        <CopyCode code={userCode} />
      </div>
      <p className="mt-1 text-label text-fg-muted">{copy.userCodeHelp}</p>
    </Card>
  );
}
