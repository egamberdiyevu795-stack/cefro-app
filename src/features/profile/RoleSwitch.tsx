"use client";

import { onPostHog } from "@/features/growth/posthog-client";
import { useState } from "react";
import { Notice, PillAction, cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { TEACHER_TERMS_TEXT } from "@/domain/teacher/rules";

/**
 * Take the teacher role, or give it back, from the Account page. Nobody approves it: the role on its own opens no
 * student's work, since a teacher sees an answer only after that student joins their class with its code and shares
 * it. Giving it back closes the person's open classes, so it asks first and says so.
 *
 * Mock mode: nothing is sent; the card says what would have happened.
 */
export function RoleSwitch({ role, mock }: { role: "student" | "teacher"; mock: boolean }) {
  const [terms, setTerms] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoDone, setDemoDone] = useState<string | null>(null);
  const ready = useHydrated();
  const toTeacher = role === "student";

  async function save() {
    setError(null);
    if (toTeacher && !terms) {
      setError("Avval yuqoridagi katakchani belgilab rozilik bering.");
      return;
    }
    if (mock) {
      setDemoDone(toTeacher ? "Namuna rejimi: bu hisob endi ustoz hisobi bo’lardi. Hech narsa o’zgarmadi." : "Namuna rejimi: endi o’qitish o’chirilgan va sinflar yopilgan bo’lardi. Hech narsa o’zgarmadi.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/account/role", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(toTeacher ? { role: "teacher", acceptedTerms: true } : { role: "student" }),
      });
      if (!response.ok) {
        setError("Bo’lmadi. Qayta urinib ko’ring.");
        return;
      }
      onPostHog((posthog) => posthog.capture("teacher_role_changed", { new_role: toTeacher ? "teacher" : "student" }));
      window.location.reload(); // the page's own cards change with the role
    } catch {
      setError("CEFRO’ga ulanib bo’lmadi. Internetni tekshirib, qayta urinib ko’ring.");
    } finally {
      setBusy(false);
    }
  }

  if (demoDone) return <Notice>{demoDone}</Notice>;

  if (!toTeacher) {
    return (
      <div className="space-y-3">
        {confirming ? (
          <>
            <p className="text-body text-fg">Sinflaringiz yopiladi va o’quvchilaringiz ishlarini siz bilan ulashishni to’xtatadi. Ularning o’z mashqlari o’zgarmaydi.</p>
            <div className="flex flex-wrap gap-2">
              {/* Account holds no black button: the confirm is red, the way out grey. */}
              <PillAction type="button" variant="danger" onClick={() => void save()} disabled={busy || !ready} testId="stop-teaching-confirm">
                {busy ? "Bir lahza…" : "O’qitishni to’xtatish"}
              </PillAction>
              <PillAction type="button" variant="quiet" onClick={() => setConfirming(false)} disabled={busy}>
                O’qitishni davom ettirish
              </PillAction>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className={cx("min-h-11 text-body text-fg-muted underline underline-offset-4 hover:text-fg", styles.FOCUS_RING)}
            data-testid="stop-teaching"
          >
            O’qitishni to’xtatish
          </button>
        )}
        {error && <Notice tone="alert">{error}</Notice>}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-body text-fg-muted">
        Sinf oching, o’quvchilaringizga kodini bering va siz bilan ulashganlar speakingini kuzating. O’z mashqlaringiz saqlanib qoladi.
      </p>
      <label className="flex cursor-pointer items-start gap-3 text-body text-fg-muted">
        <input
          type="checkbox"
          checked={terms}
          onChange={(event) => setTerms(event.currentTarget.checked)}
          disabled={!ready}
          className="mt-0.5 size-4 shrink-0 accent-primary"
        />
        <span>{TEACHER_TERMS_TEXT}</span>
      </label>
      <PillAction type="button" variant="quiet" onClick={() => void save()} disabled={busy || !ready} testId="become-teacher">
        {busy ? "Bir lahza…" : "CEFRO bilan o’qiting"}
      </PillAction>
      {error && <Notice tone="alert">{error}</Notice>}
    </div>
  );
}
