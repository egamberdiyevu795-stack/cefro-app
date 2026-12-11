import { PillButton } from "@/components/ds";
import { PRICING_COPY as copy } from "@/content/copy/uz";

export type PlanBannerState =
  | { kind: "trial"; daysLeft: number }
  | { kind: "plan"; until: { day: number; month: number } }
  | { kind: "locked" }
  | { kind: "none" };

/**
 * The Darslar tab's quiet line about the 10 free days or the plan (owner, 11 Dec), and the free mock once a part's lessons
 * are all finished. Quiet buttons only: the page's one black button stays the course's own.
 */
export function PlanBanner({ state, freeMock, pricingHref, mockHref }: { state: PlanBannerState; freeMock: boolean; pricingHref: string; mockHref: string }) {
  if (state.kind === "none" && !freeMock) return null;
  return (
    <div className="mx-auto mb-4 grid w-full max-w-2xl gap-3 lg:max-w-4xl" data-testid="plan-banner" data-state={state.kind}>
      {freeMock && (
        <div className="rounded-card bg-card p-4 shadow-card" data-testid="free-mock">
          <p className="text-title font-medium text-fg">{copy.freeMockTitle}</p>
          <p className="mt-1 text-body text-fg">{copy.freeMockText}</p>
          <PillButton href={mockHref} variant="quiet" size="md" icon="play" className="mt-3">
            {copy.freeMockButton}
          </PillButton>
        </div>
      )}
      {state.kind !== "none" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-well px-4 py-3">
          <p className="text-label font-medium text-fg">
            {state.kind === "trial" ? copy.trialLeft(state.daysLeft) : state.kind === "plan" ? copy.planActive(state.until) : copy.bannerLocked}
          </p>
          {state.kind !== "plan" && (
            <PillButton href={pricingHref} variant="light" size="sm">
              {copy.bannerSeePlan}
            </PillButton>
          )}
        </div>
      )}
    </div>
  );
}
