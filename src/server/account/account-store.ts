import "server-only";
import { and, eq, isNotNull } from "drizzle-orm";
import { accountDisplayName, isPlaceholderEmail, nameProblem, normaliseName } from "@/domain/account";
import { getDb } from "@/server/db/client";
import { authAccounts, users } from "@/server/db/schema";
import { HttpError } from "@/server/errors";

/** What the Profile and Settings pages show about the caller's own account. Never another user's. */
export type AccountInfo =
  | {
      kind: "registered";
      name: string | null;
      /** The student's own email. Null for a Telegram account: its stored email is a placeholder the student never typed. */
      email: string | null;
      /** Linked Telegram, with the @username when Telegram gave one. Null: not linked. */
      telegram: { username: string | null } | null;
      /** False for a Telegram account: there is no password to change, and none to ask for before deleting. */
      hasPassword: boolean;
      memberSince: string;
    }
  | { kind: "anonymous"; memberSince: string | null };

/** The caller's account (by their own user id, from `findCurrentUserId`). An unknown id is an anonymous visitor. */
export async function readAccount(userId: string | null): Promise<AccountInfo> {
  if (!userId) return { kind: "anonymous", memberSince: null };
  const row = await (await getDb())
    .select({ kind: users.kind, name: users.name, email: users.email, telegramId: users.telegramId, telegramUsername: users.telegramUsername, createdAt: users.createdAt, mergedInto: users.mergedIntoUserId })
    .from(users)
    .where(eq(users.id, userId))
    .get();
  if (!row || row.kind !== "registered" || !row.email || row.mergedInto) return { kind: "anonymous", memberSince: row?.createdAt.toISOString() ?? null };
  return {
    kind: "registered",
    name: accountDisplayName(row.name, row.email),
    email: isPlaceholderEmail(row.email) ? null : row.email,
    telegram: row.telegramId ? { username: row.telegramUsername } : null,
    hasPassword: await hasPassword(userId),
    memberSince: row.createdAt.toISOString(),
  };
}

/** Does this account sign in with a password? A Telegram account has none (server/auth/telegram-plugin.ts). */
export async function hasPassword(userId: string): Promise<boolean> {
  const row = await (await getDb())
    .select({ id: authAccounts.id })
    .from(authAccounts)
    .where(and(eq(authAccounts.userId, userId), isNotNull(authAccounts.password)))
    .get();
  return Boolean(row);
}

/** Save the account's display name (the name the Account menu shows): 1–50 characters, not an email address. */
export async function saveName(userId: string, value: unknown): Promise<string> {
  const problem = nameProblem(value);
  if (problem) throw new HttpError(400, "invalid_name", problem);
  const name = normaliseName(value as string);
  await (await getDb()).update(users).set({ name, updatedAt: new Date() }).where(eq(users.id, userId)).run();
  return name;
}
