import "server-only";
import { adminRoleOf } from "@/server/access/admin";

/**
 * Who may talk to Cefro. For now only the owner (23 Dec): he sees it exactly where students will, in the ordinary app.
 * Opening it to students is a change here, together with the recording consent; their limits are
 * already in place (limits.ts, config/voice.ts).
 */
export async function canTalkToCefro(userId: string | null): Promise<boolean> {
  return userId !== null && (await adminRoleOf(userId)) === "owner";
}

/** The owner films and tests: only the whole app's daily voice budget holds for him. */
export async function noPersonalLimit(userId: string): Promise<boolean> {
  return (await adminRoleOf(userId)) === "owner";
}
