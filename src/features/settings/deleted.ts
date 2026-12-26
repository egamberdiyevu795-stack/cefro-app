/** Where "Hisobimni o’chirish" lands, and what it says there. Pure and browser-safe. */

export const ACCOUNT_DELETED = "Hisobingiz va barcha ma’lumotlaringiz o’chirildi.";
/** The home page (task list), with the message. The account and its sign-in cookies are already gone by then. */
export const ACCOUNT_DELETED_HREF = "/?deleted=1";

export function isAccountDeletedQuery(query: Record<string, string | string[] | undefined>): boolean {
  const value = query.deleted;
  return (Array.isArray(value) ? value[0] : value) === "1";
}

/** The Account page with the delete step open: where a Telegram account comes back to after signing in once more. */
export const DELETE_STEP_PARAM = "ochirish";
export const DELETE_STEP_HREF = `/profile?${DELETE_STEP_PARAM}=1`;
