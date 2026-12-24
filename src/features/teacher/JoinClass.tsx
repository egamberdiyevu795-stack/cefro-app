"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { onPostHog } from "@/features/growth/posthog-client";
import { useState } from "react";
import { cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { PIN_PROBLEM, isPin } from "@/domain/teacher/exam-laptop";
import { JOIN_CODE_LENGTH, SHARE_TEXT, UNKNOWN_CODE_MESSAGE, normaliseJoinCode, shownNameProblem } from "@/domain/teacher/rules";

type Invite = { className: string; teacherName: string };

const FIELD = cx("h-11 w-full rounded-tile border border-fg-subtle bg-card px-3 text-body text-fg placeholder:text-fg-muted", styles.FOCUS_RING);
const PRIMARY_SUBMIT = cx(
  "inline-flex h-11 items-center justify-center rounded-full bg-primary text-on-primary px-6 text-body font-medium hover:bg-primary-hover disabled:opacity-60",
  styles.FOCUS_RING,
);

async function post(url: string, body: unknown): Promise<{ ok: true; data: unknown } | { ok: false; message: string }> {
  try {
    const response = await fetch(url, { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => null);
    if (response.ok) return { ok: true, data };
    return { ok: false, message: (data as { error?: { message?: string } } | null)?.error?.message ?? "Bo’lmadi. Qayta urinib ko’ring." };
  } catch {
    return { ok: false, message: "CEFRO’ga ulanib bo’lmadi. Internetni tekshirib, qayta urinib ko’ring." };
  }
}

/**
 * Join a class (S1) then Share (S2), on one page. S1: the code (6 characters, not case-sensitive), the black
 * "Davom etish". S2: who the code belongs to, "Ustozingiz ko’radigan ism" (prefilled, editable, this class only), what the
 * teacher will and won't see, what happens on leaving, the black "Shu ustoz bilan ulashish" and a quiet "Hozir emas".
 * Nothing is stored before that tap.
 *
 * `demo` (mock mode): only the demo code works (`demoInvite`); Share changes the page only.
 */
export function JoinClass({
  suggestedName,
  accountHref,
  demo,
  demoInvite,
  demoJoinedHref,
  initialInvite = null,
  initialCode = "",
}: {
  suggestedName: string;
  accountHref: string;
  demo: boolean;
  /** Demo: the code that works and the class it opens. */
  demoInvite?: { code: string; invite: Invite } | null;
  /** Demo: the Account page as it looks after joining. */
  demoJoinedHref?: string;
  /** Demo previews only: open straight on S2. */
  initialInvite?: Invite | null;
  initialCode?: string;
}) {
  const ready = useHydrated();
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [invite, setInvite] = useState<Invite | null>(initialInvite);
  const [name, setName] = useState(suggestedName);
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shared, setShared] = useState(false);

  const lookUp = async (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    const normalised = normaliseJoinCode(code);
    if (normalised.length !== JOIN_CODE_LENGTH) return setMessage(`Ustozingiz bergan ${JOIN_CODE_LENGTH} belgili kodni kiriting.`);
    setBusy(true);
    if (demo) {
      if (demoInvite && normalised === demoInvite.code) setInvite(demoInvite.invite);
      else setMessage(UNKNOWN_CODE_MESSAGE);
    } else {
      const result = await post("/api/classes/lookup", { code: normalised });
      if (result.ok) setInvite(result.data as Invite);
      else setMessage(result.message);
    }
    setBusy(false);
  };

  const share = async (event: React.FormEvent) => {
    event.preventDefault();
    const problem = shownNameProblem(name);
    if (problem) return setMessage(problem);
    // The class PIN for the exam laptop: 4 digits, kept hashed, never shown to the teacher.
    if (!isPin(pin)) return setMessage(PIN_PROBLEM);
    setBusy(true);
    setMessage(null);
    if (demo) setShared(true);
    else {
      const result = await post("/api/classes", { code: normaliseJoinCode(code), shownName: name, pin });
      if (result.ok) {
        onPostHog((posthog) => posthog.capture("class_joined"));
        router.push(accountHref);
        router.refresh();
      } else setMessage(result.message);
    }
    setBusy(false);
  };

  if (shared && invite) {
    return (
      <section aria-labelledby="shared-title" className="rounded-card bg-card p-5 shadow-card sm:p-6" data-testid="shared">
        <h1 id="shared-title" className="text-title font-medium tracking-[-0.01em] text-fg">
          Siz {invite.teacherName} bilan ulashyapsiz
        </h1>
        <p className="mt-2 text-body text-fg">
          {invite.className} · {name.trim()}. Every part and mock you make from now on, and your recordings, are shared. Demo mode: nothing was saved.
        </p>
        <Link href={demoJoinedHref ?? accountHref} className={cx(styles.SMALL_ACTION, "mt-4 min-h-9")}>
          Hisobingizga qaytish
        </Link>
      </section>
    );
  }

  if (!invite) {
    return (
      <section aria-labelledby="join-title" className="rounded-card bg-card p-5 shadow-card sm:p-6" data-testid="join-step">
        <h1 id="join-title" className="text-title font-medium tracking-[-0.01em] text-fg">
          Sinfga qo’shilish
        </h1>
        <p className="mt-2 text-body text-fg-muted">Ustozingiz bergan kodni kiriting. Keyingi ekranda tasdiqlamaguningizcha hech narsa ulashilmaydi.</p>
        <form method="post" onSubmit={(e) => void lookUp(e)} noValidate className="mt-5">
          <label htmlFor="join-code" className="text-caption font-semibold text-fg">
            Sinf kodi
          </label>
          <input
            id="join-code"
            name="code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={12}
            placeholder="e.g. K7M4QD"
            className={cx(FIELD, "mt-1 uppercase tracking-[0.12em]")}
            disabled={!ready}
            aria-describedby={message ? "join-problem" : undefined}
          />
          {message && (
            <p role="alert" id="join-problem" className="mt-2 text-label text-fg">
              {message}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button type="submit" disabled={!ready || busy} className={PRIMARY_SUBMIT}>
              Davom etish
            </button>
            <Link href={accountHref} className={cx(styles.SMALL_ACTION, "min-h-9")}>
              Bekor qilish
            </Link>
          </div>
        </form>
      </section>
    );
  }

  return (
    <section aria-labelledby="share-title" className="rounded-card bg-card p-5 shadow-card sm:p-6" data-testid="share-step">
      <p className="text-caption text-fg-muted">Ustoz bilan ulashish</p>
      <h1 id="share-title" className="mt-1 text-title font-medium tracking-[-0.01em] text-fg">
        {invite.teacherName} · {invite.className}
      </h1>
      <form method="post" onSubmit={(e) => void share(e)} noValidate className="mt-5">
        <label htmlFor="shown-name" className="text-caption font-semibold text-fg">
          Ustozingiz ko’radigan ism
        </label>
        <input
          id="shown-name"
          name="shownName"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="given-name"
          maxLength={30}
          className={cx(FIELD, "mt-1")}
          disabled={!ready}
          aria-describedby="shown-name-note"
        />
        <p id="shown-name-note" className="mt-1 text-label text-fg-muted">
          Faqat shu sinf uchun.
        </p>
        <label htmlFor="class-pin" className="mt-4 block text-caption font-semibold text-fg">
          Sinf PIN’i
        </label>
        <input
          id="class-pin"
          name="pin"
          type="password"
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete="off"
          maxLength={4}
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
          className={cx(FIELD, "mt-1 w-32 tracking-[0.3em]")}
          disabled={!ready}
          aria-describedby="class-pin-note"
          data-testid="class-pin"
        />
        <p id="class-pin-note" className="mt-1 text-label text-fg-muted">
          4 ta raqam. Sinf mocki uchun uni ustozingiz noutbukida yozasiz, shunda hech kim sizning nomingizdan yozib ololmaydi. Ustozingiz uni ko’rmaydi. Keyinroq o’zgartirishingiz mumkin: Hisob, Sinflaringiz.
        </p>
        <dl className="mt-5 flex flex-col gap-3 border-t border-line pt-4 text-body">
          <div>
            <dt className="text-caption font-semibold text-fg">Ko’radi</dt>
            <dd className="mt-0.5">
              <ul className="list-disc pl-5 text-fg" data-testid="will-see">
                {SHARE_TEXT.willSee.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </dd>
          </div>
          <div>
            <dt className="text-caption font-semibold text-fg">Ko’rmaydi</dt>
            <dd className="mt-0.5 text-fg">{SHARE_TEXT.wontSee}</dd>
          </div>
          <div>
            <dt className="text-caption font-semibold text-fg">Agar chiqsangiz</dt>
            <dd className="mt-0.5 text-fg">{SHARE_TEXT.leaveAccess}</dd>
            <dd className="mt-1 text-fg-muted">{SHARE_TEXT.leavePairs}</dd>
          </div>
        </dl>
        {message && (
          <p role="alert" className="mt-3 text-label text-fg">
            {message}
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!ready || busy} className={PRIMARY_SUBMIT}>
            Shu ustoz bilan ulashish
          </button>
          <Link href={accountHref} className={cx(styles.SMALL_ACTION, "min-h-9")}>
            Hozir emas
          </Link>
        </div>
      </form>
    </section>
  );
}
