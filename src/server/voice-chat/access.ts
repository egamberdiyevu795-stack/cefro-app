import "server-only";
import { adminRoleOf } from "@/server/access/admin";

/**
 * Who may talk to Cefro. For now only the owner (23 Dec): he sees it exactly where students will, in the ordinary app.
 * Opening it to students is a change here, together with a daily limit per student and the recording consent.
 */
export async function canTalkToCefro(userId: string | null): Promise<boolean> {
  return userId !== null && (await adminRoleOf(userId)) === "owner";
}
