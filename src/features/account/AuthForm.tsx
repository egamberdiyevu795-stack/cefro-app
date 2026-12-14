"use client";

import Link from "next/link";
import { recheckIdentityNextPage } from "@/features/growth/identify-on-load";
import { postHogSoon } from "@/features/growth/posthog-client";
import { useState, type FormEvent } from "react";
import { Notice, PillAction, Segmented, TextField, cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/domain/account";
import { TEACHER_TERMS_TEXT } from "@/domain/teacher/rules";
import { SIGN_IN } from "@/features/entry/content";

/**
 * Sign-in / registration form. It only talks to the auth endpoints; the server decides everything (the browser never
 * sends or chooses a user id), and the page is reloaded afterwards so every part of it sees the new state.
 *
 * The submit button is disabled until the page is ready (`useHydrated`). Before the scripts ran, a tap (or Enter)
 * submitted the form the browser's way: a GET to the same page with the email and password in the address (and so in
 * the browser history and server logs), the page reloaded and nothing was signed in. With the only submit button
 * disabled, Enter submits nothing either. The fields stay usable: they are read when the form is sent.
 *
 * Second layer: `method="post"`. Should the form ever be submitted without the app (scripts blocked or failed), the
 * browser sends the email and password in the request body, never in the address. The app always handles the submit
 * itself (`preventDefault`), so the method changes nothing when it runs.
 *
 * Built only from design-system components (`components/ds`), so a theme change restyles it. Registration asks only
 * for email and password: it sends an empty name, so the account starts with none (a name is never made from the
 * email) and the student sets it later on the Account page. The server's name rules (1–50 characters after trimming,
 * not an email address) still apply to any name a sign-up request sends.
 *
 * Registration also asks who the account is for. "A teacher" is chosen here, not approved by the owner: the role on
 * its own opens no student's work (a teacher sees an answer only after that student joins their class with its code
 * and shares it), so the terms line under it is all it takes. The account is created first and its role set straight
 * after, so a failure there still leaves a working account that the Account page can switch.
 *
 * Mock mode (`mock`, the pages' `?mock=1`): the same form, but nothing is ever sent; submitting says so.
 *
 * `forgotHref` (sign in only): the "Parolni unutdingizmi?" link under the password, given only when this server can send the
 * reset email (server/email/email.ts), so it is never a link to a dead end.
 */
export function AuthForm({ mode, next, mock = false, forgotHref }: { mode: "login" | "register"; next: string; mock?: boolean; forgotHref?: string }) {
  const [error, setError] = useState<string | null>(null);
  // Which field the error is about: shown right under that field, which gets the focus (owner, 13 Dec: on the sign-up page
  // students tapped the "Parol kiriting." message at the top of the form again and again, the empty field out of sight).
  const [errorField, setErrorField] = useState<"email" | "password" | null>(null);
  const fieldError = (field: "email" | "password", message: string) => {
    setError(message);
    setErrorField(field);
    document.getElementById(field)?.focus();
  };
  const [demoSent, setDemoSent] = useState(false);
  const [busy, setBusy] = useState(false);
  // Sign-up only: who the account is for. A teacher's account is the same account with classes; the role opens no
  // student's work by itself, so nobody has to approve it.
  const [role, setRole] = useState<"student" | "teacher">("student");
  const [terms, setTerms] = useState(false);
  const isRegister = mode === "register";
  const ready = useHydrated();
  const needsTerms = isRegister && role === "teacher" && !terms;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setErrorField(null);
    if (mock) {
      setDemoSent(true); // mock mode never calls an API
      return;
    }
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (email.length === 0) return fieldError("email", "Emailingizni kiriting.");
    if (password.length === 0) return fieldError("password", isRegister ? "Parol o‘ylab toping va shu yerga yozing (kamida 8 ta belgi)." : "Parolingizni kiriting.");
    if (isRegister) {
      // Say what is wrong with the password instead of a generic failure (the server enforces the same limits).
      if (password.length < PASSWORD_MIN_LENGTH) return fieldError("password", `Parol juda qisqa. Kamida ${PASSWORD_MIN_LENGTH} ta belgi ishlating.`);
      if (password.length > PASSWORD_MAX_LENGTH) return fieldError("password", `Parol juda uzun. Ko’pi bilan ${PASSWORD_MAX_LENGTH} ta belgi ishlating.`);
    }
    setBusy(true);
    try {
      let response = await fetch(isRegister ? "/api/auth/sign-up/email" : "/api/auth/sign-in/email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(isRegister ? { email, password, name: "" } : { email, password }),
      });
      // Sign-up with an email that already has an account (14 Dec, a student's complaint: she came back to "Hisob ochish"
      // with her email and was only told she could not): try signing in with what she typed. Right password: she is in.
      let signedInInstead = false;
      if (isRegister && response.status === 422) {
        const login = await fetch("/api/auth/sign-in/email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ email, password }),
        });
        if (login.ok) {
          response = login;
          signedInInstead = true;
        } else {
          return fieldError("password", EXISTING_ACCOUNT_WRONG_PASSWORD);
        }
      }
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { message?: string; error?: { code?: string; message?: string } } | null;
        // The server's own name check (sign-up; never hit by this form, which sends no name): its message says what to change.
        if (body?.error?.code === "invalid_name" && body.error.message) setError(body.error.message);
        else setError(friendlyMessage(response.status, body?.error?.message ?? body?.message, isRegister));
        return;
      }
      // Tell analytics who signed in, once: the account's own id is the distinct id; email is a person property.
      // This merges what the browser did anonymously into the account and sticks until sign-out (`posthog.reset`).
      const signedIn = (await response.json().catch(() => null)) as { userId?: unknown } | null;
      if (typeof signedIn?.userId === "string" && signedIn.userId) {
        recheckIdentityNextPage();
        // The page reloads below, so PostHog is loaded now if the page had not done it yet (1 s at most, then the sign-in
        // goes on without it: features/growth/posthog-client.ts).
        const posthog = await postHogSoon(1000);
        posthog?.identify(signedIn.userId, { email, role: isRegister && !signedInInstead ? role : undefined });
        if (isRegister && !signedInInstead) posthog?.capture("user_signed_up", { role, method: "email" });
        else posthog?.capture("user_signed_in", { method: "email", via: signedInInstead ? "register_form" : undefined });
      }
      // The account exists and is signed in; now its role. A failure here leaves a working student account, and the
      // Account page can still switch it, so it never costs the person their sign-up.
      if (isRegister && !signedInInstead && role === "teacher") {
        const roleResponse = await fetch("/api/account/role", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ role: "teacher", acceptedTerms: true }),
        });
        if (!roleResponse.ok) {
          setError("Hisobingiz ochildi, lekin uni ustoz hisobi qilib bo’lmadi. O’zgartirish uchun Hisob sahifasini oching.");
          return;
        }
      }
      // A new student's welcome and first lesson (the register page's default) are for students: a teacher goes to Home instead.
      window.location.href = isRegister && role === "teacher" && (next === "/welcome" || next.startsWith("/learn/")) ? "/" : next; // full reload: every part of the page now reflects the signed-in account
    } catch {
      setError("CEFRO’ga ulanib bo’lmadi. Internetni tekshirib, qayta urinib ko’ring.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-4" noValidate>
      <TextField id="email" name="email" label="Email" type="email" autoComplete="email" required aria-invalid={errorField === "email" || undefined} />
      {error && errorField === "email" && <Notice tone="alert">{error}</Notice>}
      <TextField
        id="password"
        name="password"
        label="Parol"
        type="password"
        autoComplete={isRegister ? "new-password" : "current-password"}
        required
        minLength={PASSWORD_MIN_LENGTH}
        maxLength={PASSWORD_MAX_LENGTH}
        hint={isRegister ? "Kamida 8 ta belgi." : undefined}
        aria-invalid={errorField === "password" || undefined}
      />
      {error && errorField === "password" && <Notice tone="alert">{error}</Notice>}
      {isRegister && error === EXISTING_ACCOUNT_WRONG_PASSWORD && (
        <div className="flex gap-4 text-label font-semibold" data-testid="existing-account-links">
          <Link href={`/login?next=${encodeURIComponent(next)}`} className="text-fg underline">
            {EXISTING_ACCOUNT_LINKS.signIn}
          </Link>
          {/* Only where this server can send the reset email (server/email/email.ts). */}
          {forgotHref && (
            <Link href={forgotHref} className="text-fg underline">
              {EXISTING_ACCOUNT_LINKS.reset}
            </Link>
          )}
        </div>
      )}
      {isRegister && (
        <fieldset className="space-y-3">
          <legend className="text-caption font-semibold text-fg">CEFRO’dan foydalanaman…</legend>
          <RoleSegment current={role} onPick={setRole} ready={ready} />
          {role === "teacher" && (
            <label className="flex cursor-pointer items-start gap-3 text-body text-fg-muted">
              <input
                type="checkbox"
                name="terms"
                checked={terms}
                onChange={(event) => setTerms(event.currentTarget.checked)}
                disabled={!ready}
                className="mt-0.5 size-4 shrink-0 accent-primary"
              />
              <span>{TEACHER_TERMS_TEXT}</span>
            </label>
          )}
        </fieldset>
      )}
      {!isRegister && forgotHref && (
        <p className="-mt-2 flex justify-end">
          <Link href={forgotHref} className={cx("inline-flex min-h-11 items-center px-1 text-body text-fg-muted underline underline-offset-4", styles.FOCUS_RING)}>
            {SIGN_IN.forgot}
          </Link>
        </p>
      )}
      {error && errorField === null && <Notice tone="alert">{error}</Notice>}
      {demoSent && <Notice>Namuna rejimi: hech narsa yuborilmadi va hisob ishlatilmadi.</Notice>}
      <PillAction type="submit" size="lg" disabled={busy || !ready || needsTerms} className="w-full">
        {busy ? "Bir lahza…" : isRegister ? "Hisob ochish" : "Kirish"}
      </PillAction>
    </form>
  );
}

const ROLE_LINES = {
  student: "Mashq qilish, darajamni bilish va avval nimani tuzatishni ko’rish.",
  teacher: "Sinf ochib, o’quvchilarim speakingini kuzatish.",
} as const;

/**
 * Who the account is for, as a two-part switch (grey track, the chosen side a white pill) with one line under it for the
 * chosen role. Real radio buttons underneath, so the keyboard and screen readers work as they would for any radio group.
 */
function RoleSegment({ current, onPick, ready }: { current: "student" | "teacher"; onPick: (role: "student" | "teacher") => void; ready: boolean }) {
  return (
    <>
      <Segmented
        name="role"
        options={[
          { value: "student", label: "O’quvchi" },
          { value: "teacher", label: "Ustoz" },
        ]}
        value={current}
        onChange={onPick}
        disabled={!ready}
      />
      <p className="text-label text-fg-muted" aria-live="polite">
        {ROLE_LINES[current]}
      </p>
    </>
  );
}

/** DRAFT (Claude, 14 Dec): sign-up with an email that already has an account, and a password that does not match it. */
export const EXISTING_ACCOUNT_WRONG_PASSWORD = "Bu email bilan hisobingiz bor ekan, lekin parol mos kelmadi. «Kirish»ni bosing va to‘g‘ri parolni yozing.";
/** DRAFT (Claude, 14 Dec): the two ways on, as links right under that message. */
export const EXISTING_ACCOUNT_LINKS = { signIn: "Kirish", reset: "Parolni tiklash" } as const;

function friendlyMessage(status: number, serverMessage: string | undefined, isRegister: boolean): string {
  if (status === 429) return serverMessage ?? "Urinishlar juda ko’p. Bir necha daqiqa kutib, qayta urinib ko’ring.";
  if (isRegister && /password.*too short/i.test(serverMessage ?? "")) return `Parol juda qisqa. Kamida ${PASSWORD_MIN_LENGTH} ta belgi ishlating.`;
  if (isRegister && /password.*too long/i.test(serverMessage ?? "")) return `Parol juda uzun. Ko’pi bilan ${PASSWORD_MAX_LENGTH} ta belgi ishlating.`;
  if (isRegister && status === 422) return "Bu email bilan hisob ochib bo’lmaydi. Hisobingiz bo’lsa, kiring.";
  if (!isRegister && (status === 401 || status === 400)) return "Email yoki parol noto’g’ri.";
  return "Nimadir xato ketdi. Qayta urinib ko’ring.";
}
