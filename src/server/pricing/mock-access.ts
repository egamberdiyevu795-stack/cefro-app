import "server-only";
import { accessLimitsOn, accessSummary } from "@/server/access/access-store";

/**
 * What the paywall needs to know about a student, from the credits on the server (domain/credits.ts):
 *
 *   mocksLeft:    the mock balance; 0 sends the student to /pricing at "Start mock". Null when it does not apply (no
 *                 account, or credits off with ACCESS_LIMITS): nobody is sent to the paywall then.
 *   hasPurchased: true once mocks were added to the account (the owner adds them on /admin after a Telegram payment),
 *                 which hides the one-time trial block.
 */
export interface MockAccess {
  mocksLeft: number | "unlimited" | null;
  hasPurchased: boolean;
}

export async function getMockAccess(userId: string | null): Promise<MockAccess> {
  if (!userId) return { mocksLeft: null, hasPurchased: false };
  const summary = await accessSummary(userId);
  return {
    mocksLeft: summary.registered && accessLimitsOn() ? summary.mocksLeft : null,
    hasPurchased: summary.access.mocksGranted > 0 || summary.access.mocksUnlimited,
  };
}
