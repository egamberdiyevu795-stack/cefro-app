import { Card, PillButton, cx } from "@/components/ds";
import { CREDITS_COPY } from "@/content/copy/uz";
import { leftLabel, type Left } from "@/domain/access";
import { mockLink } from "@/features/demo/demo-mode";

/**
 * The full mock on Home (owner, 26 Dec: Home had no way to it at all, only Mashq did). It took the place of "Keyingi mashq",
 * which repeated the part cards. `left`: mocks on the account; 0 says the price and opens the prices, never a lock. A mock left
 * halfway has its own card (ContinueMockCard) and this one is not shown.
 */
export function HomeMockCard({ left, free = false, primary = false, mock = false, className }: { left: Left | null; /** The one mock left is the free gift. */ free?: boolean; /** Home's one black button (no lesson left to do). */ primary?: boolean; mock?: boolean; className?: string }) {
  const none = left === 0;
  return (
    <Card aria-labelledby="home-mock-title" className={cx("flex flex-col", className)} data-testid="home-mock" data-left={left ?? undefined}>
      <h2 id="home-mock-title" className="text-title font-medium tracking-[-0.01em] text-fg">
        To’liq mock imtihon
      </h2>
      <p className="mt-1 text-label text-fg-muted">
        {none ? CREDITS_COPY.mockPaid : "Barcha 4 qism, taxminan 15 daqiqa, haqiqiy imtihondagidek."}
        {!none && !free && left !== null && ` Qolgan mocklar: ${leftLabel(left)}`}
      </p>
      {free && (
        <p className="mt-3 text-label font-medium text-fg" data-testid="free-mock-once">
          <span aria-hidden="true">🎁 </span>
          {CREDITS_COPY.freeMockOnce}
        </p>
      )}
      <div className="mt-auto pt-4">
      <PillButton href={mockLink(none ? "/pricing?sabab=mock" : "/practice/mock", mock)} variant={primary ? "primary" : "quiet"} size="lg" className="w-full sm:w-auto">
        {none ? CREDITS_COPY.mockBuy : "Mock imtihonni boshlash"}
      </PillButton>
      </div>
    </Card>
  );
}
