"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Card, CardHeader, cx } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { ADMIN_COPY } from "@/content/copy/admin";
import { MAX_AMOUNT, type AccessSettings } from "@/domain/access";
import { MAX_INVITE_EVERY } from "@/domain/growth/invites";
import { FIELD, QUIET_BUTTON, errorMessage } from "@/features/account/fields";

const copy = ADMIN_COPY.newUsers;
const NUMBER_FIELD = cx(FIELD, "inline-block h-9 w-20 max-w-[5rem] px-2 text-center tabular-nums");

/**
 * The defaults for new accounts, each written as the sentence a student would live by, with the number inside it. One
 * "Save defaults" button saves all of them together (the stored values are exactly what was on screen).
 */
export function NewUsersForm({ initial }: { initial: AccessSettings }) {
  const router = useRouter();
  const ready = useHydrated();
  const id = useId();
  const [saved, setSaved] = useState(initial);
  const [freeMocks, setFreeMocks] = useState(String(initial.freeMocks));
  const [freeTests, setFreeTests] = useState(String(initial.freePracticePerDay));
  const [freeRetries, setFreeRetries] = useState(String(initial.freeRetries));
  const [inviteEvery, setInviteEvery] = useState(String(initial.inviteEvery));
  const [telegram, setTelegram] = useState(`@${initial.supportTelegram}`);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const dirty =
    freeMocks !== String(saved.freeMocks) ||
    freeTests !== String(saved.freePracticePerDay) ||
    freeRetries !== String(saved.freeRetries) ||
    inviteEvery !== String(saved.inviteEvery) ||
    telegram !== `@${saved.supportTelegram}`;

  async function save() {
    if (busy || !dirty) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          freeMocks: Number(freeMocks),
          freePracticePerDay: Number(freeTests),
          freeRetries: Number(freeRetries),
          inviteEvery: Number(inviteEvery),
          supportTelegram: telegram,
        }),
      });
      if (!response.ok) return setMessage({ ok: false, text: await errorMessage(response, copy.network) });
      const next = ((await response.json()) as { settings: AccessSettings }).settings;
      setSaved(next);
      setTelegram(`@${next.supportTelegram}`);
      setMessage({ ok: true, text: copy.saved });
      router.refresh();
    } catch {
      setMessage({ ok: false, text: copy.network });
    } finally {
      setBusy(false);
    }
  }

  const number = (value: string, set: (v: string) => void, label: string, testId: string, max = MAX_AMOUNT, min = 0) => (
    <input type="number" inputMode="numeric" min={min} max={max} value={value} onChange={(e) => set(e.target.value)} disabled={!ready || busy} className={NUMBER_FIELD} aria-label={label} data-testid={testId} />
  );

  return (
    <Card aria-labelledby={`${id}-title`} data-testid="admin-new-users">
      <CardHeader id={`${id}-title`} title={ADMIN_COPY.nav.newUsers} />
      <form
        noValidate
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <p className="text-label text-fg-muted">{copy.intro}</p>
        <p className="text-body text-fg">
          {copy.freeMocksBefore} {number(freeMocks, setFreeMocks, "Free full mocks", "free-mocks")} {copy.freeMocksAfter}
        </p>
        <p className="text-body text-fg">
          {copy.freeTestsBefore} {number(freeTests, setFreeTests, "Free single-part tests a day", "free-tests")} {copy.freeTestsAfter}
        </p>
        <p className="text-body text-fg">
          {copy.freeRetriesBefore} {number(freeRetries, setFreeRetries, "Free retries", "free-retries")} {copy.freeRetriesAfter}
        </p>
        <div>
          <p className="text-body text-fg">
            {copy.inviteBefore} {number(inviteEvery, setInviteEvery, "Friends per full mock", "invite-every", MAX_INVITE_EVERY, 1)} {copy.inviteAfter}
          </p>
          <p className="mt-1 text-label text-fg-muted">{copy.inviteNote}</p>
        </div>
        <p className="text-body text-fg">
          {copy.supportBefore}{" "}
          <input type="text" value={telegram} onChange={(e) => setTelegram(e.target.value)} disabled={!ready || busy} className={cx(FIELD, "inline-block w-44")} aria-label="Support Telegram username" data-testid="support-telegram" />{" "}
          {copy.supportAfter}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!ready || busy || !dirty} className={QUIET_BUTTON} data-testid="save-defaults">
            {busy ? copy.saving : copy.save}
          </button>
          {message && (
            <p role={message.ok ? "status" : "alert"} className={cx("text-label", message.ok ? "text-fg" : "text-danger")}>
              {message.text}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}
