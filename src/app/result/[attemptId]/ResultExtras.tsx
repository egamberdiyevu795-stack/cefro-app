import type { AttemptView } from "@/domain/speaking/attempt";
import { readAccessSettings } from "@/server/access/access-store";
import { isHonestyCandidate } from "@/server/growth/first-answer";
import { ensureRefCode } from "@/server/growth/invites";
import { FeedbackLink } from "@/features/growth/FeedbackLink";
import { HonestyCard } from "@/features/growth/HonestyCard";

/**
 * Under every real result: the honesty pop-up (only after the account's first scored answer) and the quiet "Fikr bildirish" link to
 * the Telegram bot. Server component: it decides from the database, not from the browser.
 */
export async function ResultExtras({ userId, attempt }: { userId: string; attempt: Pick<AttemptView, "id" | "status"> }) {
  const candidate = await isHonestyCandidate(userId, attempt.id, attempt.status);
  const code = candidate ? await ensureRefCode(userId) : null;
  const inviteEvery = code ? (await readAccessSettings()).inviteEvery : 0;
  return (
    <div className="mt-4 flex flex-col gap-2" data-testid="result-extras">
      {code && <HonestyCard attemptId={attempt.id} initialStatus={attempt.status} code={code} inviteEvery={inviteEvery} />}
      <FeedbackLink />
    </div>
  );
}
