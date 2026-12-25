"use client";

import { useRouter } from "next/navigation";
import { onPostHog } from "@/features/growth/posthog-client";
import { useEffect, useId, useRef, useState } from "react";
import { useHydrated } from "@/components/ds/useHydrated";
import { styles } from "@/components/ds";
import { cx } from "@/components/ds/cx";
import { DELETE_COPY } from "@/content/copy/account";
import { DELETED_ITEMS, DELETE_CONFIRMATION, isDeleteConfirmed, type DeleteProof } from "@/domain/account";
import { DANGER_BUTTON, FIELD, FIELD_LABEL, TEXT_BUTTON, errorMessage } from "@/features/account/fields";
import { TelegramLoginButton } from "@/features/account/TelegramLoginButton";
import { ACCOUNT_DELETED_HREF, DELETE_STEP_HREF } from "./deleted";

export const DEMO_NOT_DELETED = "Namuna rejimi. Hech narsa o’chirilmadi.";

/**
 * Delete my account, in two steps on the page. First a small red "Hisobimni o’chirish"; it opens the list of exactly what
 * will be deleted (`items`, from `deletedItems`), the account's password and a field where the student types DELETE. "Delete
 * everything" stays disabled until both are filled and the field says DELETE (and until the page is ready). Then
 * `POST /api/account/delete`, which deletes it all, recordings included, and signs this browser out; the browser then
 * goes to the home page with "Hisobingiz va barcha ma’lumotlaringiz o’chirildi." Red on soft red, never black: a destructive action is never
 * the page's main one, but its risk is visible.
 *
 * `proof`: an account with a password gives it; a Telegram account has none, so it signs in with Telegram once more and
 * comes back to this step (`DELETE_STEP_HREF`), where only DELETE is left to type.
 * `demo`: both steps are shown, nothing is sent, and the page says nothing was deleted.
 */
export function DeleteAccount({
  demo = false,
  items = DELETED_ITEMS,
  proof: given = "password",
  bot = null,
  defaultOpen = false,
}: {
  demo?: boolean;
  /** What is deleted, as listed (`deletedItems`: the Teacher view adds its line when it is on). */
  items?: readonly string[];
  proof?: DeleteProof;
  /** The Telegram bot's name while Telegram sign-in is on. */
  bot?: string | null;
  /** Open on the confirm step (back from Telegram; tests). */
  defaultOpen?: boolean;
}) {
  const id = useId();
  const router = useRouter();
  const ready = useHydrated();
  const [open, setOpen] = useState(defaultOpen);
  const [typed, setTyped] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // The sign-in can grow too old while the form is open: the server says so, and the Telegram step comes back.
  const [expired, setExpired] = useState(false);
  const proof: DeleteProof = expired ? "telegram_again" : given;
  const needsPassword = proof === "password";
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (defaultOpen) box.current?.scrollIntoView({ block: "center" });
  }, [defaultOpen]);

  if (!open) {
    return (
      <div className="flex flex-col gap-2">
        <div>
          <button type="button" disabled={!ready} onClick={() => setOpen(true)} className={cx(styles.SMALL_DANGER_ACTION, "min-h-11 disabled:cursor-wait")}>
            Hisobimni o’chirish
          </button>
        </div>
        {done && (
          <p role="status" className="text-label text-fg" data-testid="delete-done">
            {done}
          </p>
        )}
      </div>
    );
  }

  function close() {
    setOpen(false);
    setTyped("");
    setPassword("");
    setError(null);
  }

  async function confirm() {
    setError(null);
    if (needsPassword && !password) return setError("Parolingizni kiriting.");
    if (!isDeleteConfirmed(typed)) return setError(`Tasdiqlash uchun ${DELETE_CONFIRMATION} deb yozing.`);
    if (demo) {
      setOpen(false);
      setTyped("");
      setPassword("");
      return setDone(DEMO_NOT_DELETED);
    }
    setBusy(true);
    let leaving = false;
    try {
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ ...(needsPassword ? { password } : {}), confirm: typed }),
      });
      if (response.status === 403 && !needsPassword) return setExpired(true);
      if (!response.ok) return setError(await errorMessage(response));
      // Signed out already (the server cleared the session): the home page, with "Your account and all your data
      // were deleted." Refreshed, so nothing on screen still shows the deleted account.
      leaving = true; // keep the button disabled while the home page loads
      onPostHog((posthog) => {
        posthog.capture("account_deleted");
        posthog.reset(); // the account is gone: the next visitor on this browser starts anonymous
      });
      router.replace(ACCOUNT_DELETED_HREF);
      router.refresh();
    } catch {
      setError("Bo’lmadi. Internetni tekshirib, qayta urinib ko’ring.");
    } finally {
      if (!leaving) setBusy(false);
    }
  }

  return (
    <form
      ref={box}
      method="post"
      noValidate
      className="flex flex-col gap-3"
      data-testid="delete-confirm"
      onSubmit={(event) => {
        event.preventDefault();
        void confirm();
      }}
    >
      <div>
        <p className="text-body font-medium text-fg">Bu butunlay o’chiriladi:</p>
        <ul className="mt-1.5 list-disc pl-5 text-body text-fg" data-testid="delete-list">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p className="mt-1.5 text-label text-fg-muted">Buni qaytarib bo’lmaydi. Barcha qurilmalarda hisobdan chiqasiz.</p>
      </div>
      {proof === "telegram_again" ? (
        <div className="flex max-w-sm flex-col gap-3" data-testid="delete-sign-in-again">
          <p className="text-body font-medium text-fg">{DELETE_COPY.signInAgain}</p>
          {bot && <TelegramLoginButton bot={bot} next={DELETE_STEP_HREF} />}
          <button type="button" onClick={close} className={cx(TEXT_BUTTON, "self-start")}>
            Bekor qilish
          </button>
        </div>
      ) : (
        <>
          {needsPassword && (
            <div>
              <label htmlFor={`${id}-password`} className={FIELD_LABEL}>
                Parolingiz
              </label>
              <input
                id={`${id}-password`}
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                disabled={!ready}
                onChange={(event) => setPassword(event.target.value)}
                className={`${FIELD} mt-1.5`}
              />
            </div>
          )}
          <div>
            <label htmlFor={id} className={FIELD_LABEL}>
              Tasdiqlash uchun {DELETE_CONFIRMATION} deb yozing
            </label>
            <input
              id={id}
              name="confirm"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={typed}
              disabled={!ready}
              onChange={(event) => setTyped(event.target.value)}
              className={`${FIELD} mt-1.5`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="submit" disabled={!ready || busy || (needsPassword && !password) || !isDeleteConfirmed(typed)} className={DANGER_BUTTON}>
              {busy ? "O’chirilmoqda…" : "Hammasini o’chirish"}
            </button>
            <button type="button" disabled={busy} onClick={close} className={TEXT_BUTTON}>
              Bekor qilish
            </button>
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="text-label text-fg">
          {error}
        </p>
      )}
    </form>
  );
}
