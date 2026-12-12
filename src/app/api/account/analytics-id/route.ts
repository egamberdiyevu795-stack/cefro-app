import { adminRoleOf } from "@/server/access/admin";
import { withErrorHandling } from "@/server/http";
import { getCurrentUser } from "@/server/identity/current-user";

/**
 * The signed-in caller's own account id, for PostHog (src/features/growth/identify-on-load.ts). Owner, 12 Dec: PostHog
 * counted 150 "visitors" for ~96 students, because a student who is signed in on a second browser (Telegram's own browser
 * after a reminder, a laptop, a cleared cookie) without signing in THERE stayed an anonymous visitor. The browser asks this
 * once per tab session while PostHog still sees it as anonymous, then identifies it as the account.
 *
 * `internal`: admins, managers and test accounts (@example.com), so PostHog can leave them out of the numbers.
 * Anonymous callers get { userId: null }. Never cached.
 */
export const GET = withErrorHandling(async () => {
  const user = await getCurrentUser();
  const headers = { "Cache-Control": "no-store" };
  if (user.kind !== "authenticated") return Response.json({ userId: null }, { headers });
  const internal = user.email.toLowerCase().endsWith("@example.com") || (await adminRoleOf(user.userId)) !== null;
  return Response.json({ userId: user.userId, internal }, { headers });
});
