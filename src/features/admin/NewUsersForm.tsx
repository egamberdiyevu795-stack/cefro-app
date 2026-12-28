"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Card, CardHeader, cx } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { ADMIN_COPY } from "@/content/copy/admin";
import { MAX_AMOUNT, perPart, type AccessSettings, type PerPart } from "@/domain/access";
import { EXAM_PART_IDS } from "@/domain/speaking/exam-part";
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
  const [freeTests, setFreeTests] = useState<PerPart<string>>(perPart((part) => String(initial.freePracticeByPart[part])));
  const [freeRetries, setFreeRetries] = useState(String(initial.freeRetries));
  const [inviteEvery, setInviteEvery] = useState(String(initial.inviteEvery));
  const [telegram, setTelegram] = useState(`@${initial.supportTelegram}`);
  const [newStudentMock, setNewStudentMock] = useState(initial.newStudentFreeMockFrom !== null);
  const [dayPlan, setDayPlan] = useState(initial.dayPlan);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const dirty =
    freeMocks !== String(saved.freeMocks) ||
    EXAM_PART_IDS.some((part) => freeTests[part] !== String(saved.freePracticeByPart[part])) ||
    freeRetries !== String(saved.freeRetries) ||
    inviteEvery !== String(saved.inviteEvery) ||
    telegram !== `@${saved.supportTelegram}` ||
    newStudentMock !== (saved.newStudentFreeMockFrom !== null) ||
    dayPlan !== saved.dayPlan;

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
          freePracticeByPart: perPart((part) => Number(freeTests[part])),
          freeRetries: Number(freeRetries),
          inviteEvery: Number(inviteEvery),
          supportTelegram: telegram,
          newStudentFreeMock: newStudentMock,
          dayPlan,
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
        <label className="flex items-start gap-2 text-body text-fg">
          <input type="checkbox" checked={newStudentMock} onChange={(e) => setNewStudentMock(e.target.checked)} disabled={!ready || busy} className="mt-1 size-4" data-testid="new-student-mock" />
          <span>
            {copy.newStudentMock}
            {saved.newStudentFreeMockFrom && <span className="block text-label text-fg-muted">{copy.newStudentMockSince(saved.newStudentFreeMockFrom.slice(0, 10))}</span>}
          </span>
        </label>
        <label className="flex items-start gap-2 text-body text-fg">
          <input type="checkbox" checked={dayPlan} onChange={(e) => setDayPlan(e.target.checked)} disabled={!ready || busy} className="mt-1 size-4" data-testid="day-plan-switch" />
          <span>
            {copy.dayPlan}
            <span className="block text-label text-fg-muted">{copy.dayPlanNote}</span>
          </span>
        </label>
        <fieldset>
          <legend className="text-body text-fg">{copy.freeTestsTitle}</legend>
          <div className="mt-2 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {EXAM_PART_IDS.map((part) => (
              <label key={part} className="flex items-center gap-2 text-body text-fg">
                <span className="w-16 shrink-0">{copy.freeTestsPart(part)}</span>
                {number(freeTests[part], (v) => setFreeTests((t) => ({ ...t, [part]: v })), `Free Part ${part} tests a day`, `free-tests-${part.replace(".", "-")}`)}
              </label>
            ))}
          </div>
          <p className="mt-1 text-label text-fg-muted">{copy.freeTestsNote}</p>
        </fieldset>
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
