"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PillAction, cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import type { BandLabel } from "@/features/result/view-model";
import { PIN_PROBLEM, isPin } from "@/domain/teacher/exam-laptop";
import { MOCK_LEVELS, UPGRADE_TEXT, joinLinkPath } from "@/domain/teacher/rules";
import type { TeacherMockRating } from "./mock-view";
import { useMarkRated } from "./ReviewProgress";
import { teacherHref, teacherLinks } from "./links";
import { bandOptionLabel, ratingText, type TeacherRating } from "./rating-text";

/*
 * The Teacher view's controls. `demo` (mock mode): every action changes the page only; nothing is sent. Otherwise the
 * action calls the API, then refreshes or moves on. Every control is disabled until the page is ready (useHydrated).
 */

async function send(url: string, method: string, body?: unknown): Promise<{ ok: true; data: unknown } | { ok: false; message: string }> {
  try {
    const response = await fetch(url, {
      method,
      credentials: "same-origin",
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = response.status === 204 ? null : await response.json().catch(() => null);
    if (response.ok) return { ok: true, data };
    return { ok: false, message: (data as { error?: { message?: string } } | null)?.error?.message ?? "Bo’lmadi. Qayta urinib ko’ring." };
  } catch {
    return { ok: false, message: "CEFRO’ga ulanib bo’lmadi. Internetni tekshirib, qayta urinib ko’ring." };
  }
}

const FIELD = cx("h-11 w-full rounded-tile border border-fg-subtle bg-card px-3 text-body text-fg placeholder:text-fg-muted", styles.FOCUS_RING);

function Problem({ text, id }: { text: string | null; id?: string }) {
  return text ? (
    <p role="alert" id={id} className="mt-2 text-label text-fg">
      {text}
    </p>
  ) : null;
}

/* ------------------------------------------------------------------------------------------------ join code (T3) */

/**
 * The class's join code, large, with the black "Qo’shilish kodini nusxalash" and a quiet "Kodni yangilash" (the old code stops at
 * once; members stay). Demo: Reset makes a new code on the page only.
 */
export function JoinCodeCard({ code: initial, classId, demo, primary = true }: { code: string; classId: string; demo: boolean; primary?: boolean }) {
  const ready = useHydrated();
  const [code, setCode] = useState(initial);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setStatus("Nusxalandi.");
    } catch {
      setStatus("Qo’lda nusxalang: yuqoridagi kodni belgilang.");
    }
  };
  /** /join/CODE opens the normal Join screen with the code filled in (nothing is shared by opening it). */
  const copyLink = async () => {
    const link = `${window.location.origin}${joinLinkPath(code)}${demo ? "?mock=1" : ""}`;
    try {
      await navigator.clipboard.writeText(link);
      setStatus("Havola nusxalandi. Uni ochish faqat kodni to’ldiradi: o’quvchilar ulashishni o’zlari tanlaydi.");
    } catch {
      setStatus(`Qo’lda nusxalang: ${link}`);
    }
  };
  const reset = async () => {
    setBusy(true);
    if (demo) {
      setCode(demoCode(code));
      setStatus("Yangi kod. Eskisi endi ishlamaydi. Namuna rejimi: hech narsa saqlanmadi.");
    } else {
      const result = await send(`/api/teacher/classes/${encodeURIComponent(classId)}/code`, "POST");
      if (result.ok) {
        setCode((result.data as { joinCode: string }).joinCode);
        setStatus("Yangi kod. Eskisi endi ishlamaydi.");
      } else setStatus(result.message);
    }
    setBusy(false);
  };

  return (
    <div>
      <p className="text-caption text-fg-muted">Qo’shilish kodi</p>
      <p className="mt-1 text-stat font-semibold tracking-[0.12em] text-fg" data-testid="join-code" aria-label={`Qo’shilish kodi ${code.split("").join(" ")}`}>
        {code}
      </p>
      <p className="mt-2 text-body text-fg-muted">O’quvchilar buni Hisob sahifasida kiritadi yoki qo’shilish havolasini ochadi.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <PillAction onClick={() => void copy()} variant={primary ? "primary" : "quiet"} icon="layers" disabled={!ready}>
          Qo’shilish kodini nusxalash
        </PillAction>
        <PillAction onClick={() => void copyLink()} variant="quiet" disabled={!ready}>
          Qo’shilish havolasini nusxalash
        </PillAction>
        <button type="button" onClick={() => void reset()} disabled={!ready || busy} className={cx(styles.SMALL_DANGER_ACTION, "min-h-9 px-2 disabled:opacity-60")}>
          Kodni yangilash
        </button>
      </div>
      <p role="status" className="mt-2 min-h-4 text-label text-fg">
        {status}
      </p>
    </div>
  );
}

/** A different made-up code for the demo's Reset (never a real one: demo codes keep an "O"). */
function demoCode(current: string): string {
  const pool = ["DEMO57", "DEMO83", "DEMO26", "DEMO42"];
  return pool[(pool.indexOf(current) + 1) % pool.length];
}

/* ------------------------------------------------------------------------------------- confirm card (quiet action) */

/**
 * A quiet action that opens a confirm card (Close class, Remove from class, Leave class). The trigger and the
 * confirming button are red (danger), Cancel grey: a destructive action is never black, but its risk is visible.
 * Demo: confirming changes the page only (`demoDone`).
 */
export function ConfirmAction({
  label,
  title,
  text,
  confirmLabel,
  request,
  then,
  demo,
  demoDone,
  testId,
}: {
  label: string;
  title: string;
  text: React.ReactNode;
  confirmLabel: string;
  /** The API call (real mode). */
  request: { url: string; method: "POST" | "DELETE" };
  /** Where to go afterwards (real mode); null: refresh this page. */
  then: string | null;
  demo: boolean;
  /** What the page says after a demo confirm. */
  demoDone: string;
  testId?: string;
}) {
  const ready = useHydrated();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const confirm = async () => {
    setBusy(true);
    if (demo) {
      setDone(true);
      setOpen(false);
    } else {
      const result = await send(request.url, request.method);
      if (result.ok) {
        if (then) router.push(then);
        else router.refresh();
        setOpen(false);
      } else setMessage(result.message);
    }
    setBusy(false);
  };

  if (done) {
    return (
      <p role="status" className="rounded-tile bg-well p-3 text-body text-fg" data-testid={testId && `${testId}-done`}>
        {demoDone}
      </p>
    );
  }
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} disabled={!ready} className={cx(styles.SMALL_DANGER_ACTION, "min-h-9 disabled:opacity-60")} data-testid={testId}>
        {label}
      </button>
    );
  }
  return (
    <div role="group" aria-labelledby={`${testId ?? "confirm"}-title`} className="rounded-tile border border-line bg-card p-4">
      <p id={`${testId ?? "confirm"}-title`} className="text-body font-semibold text-fg">
        {title}
      </p>
      <div className="mt-1 text-body text-fg-muted">{text}</div>
      <div className="mt-4 flex flex-wrap gap-2">
        <PillAction onClick={() => void confirm()} variant="danger" disabled={busy} autoFocus>
          {confirmLabel}
        </PillAction>
        <PillAction onClick={() => setOpen(false)} variant="quiet" disabled={busy}>
          Bekor qilish
        </PillAction>
      </div>
      <Problem text={message} />
    </div>
  );
}

/* ----------------------------------------------------------------------------------------------- your view (T5) */

/**
 * "Sizning fikringiz" on a shared attempt: the app's verdict, then Agree and Choose level, both grey, the same size, side by
 * side, so nothing pushes agreement. Choose level lists the part's bands with our labels. After: "Siz: Roziman" or
 * "You: Higher B2 (Band 4)" with a quiet Change. Demo: the page only.
 */
export function YourView({
  verdict,
  bands,
  initial,
  url,
  demo,
  compact = false,
  idPrefix = "your-view",
}: {
  verdict: string;
  bands: readonly BandLabel[];
  initial: TeacherRating | null;
  url: string;
  demo: boolean;
  /** Inside another card (T6's part cards): no card of its own, a smaller title. */
  compact?: boolean;
  idPrefix?: string;
}) {
  const ready = useHydrated();
  const [rating, setRating] = useState<TeacherRating | null>(initial);
  const [choosing, setChoosing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const markRated = useMarkRated();

  const save = async (next: TeacherRating) => {
    setBusy(true);
    setMessage(null);
    if (demo) {
      setRating(next);
      setChoosing(false);
      if (idPrefix) markRated(idPrefix);
    } else {
      const result = await send(url, "PUT", next);
      if (result.ok) {
        setRating((result.data as { rating: TeacherRating }).rating);
        setChoosing(false);
        if (idPrefix) markRated(idPrefix);
      } else setMessage(result.message);
    }
    setBusy(false);
  };

  return (
    <section
      aria-labelledby={`${idPrefix}-title`}
      className={compact ? "border-t border-line pt-4" : "rounded-card bg-card p-5 shadow-card sm:p-6"}
      data-testid="your-view"
    >
      {compact ? (
        <h3 id={`${idPrefix}-title`} className="text-caption font-semibold text-fg">
          Sizning fikringiz
        </h3>
      ) : (
        <h2 id={`${idPrefix}-title`} className="text-title font-medium tracking-[-0.01em] text-fg">
          Sizning fikringiz
        </h2>
      )}
      <p className="mt-2 text-body text-fg" data-testid="app-verdict">
        {verdict}
      </p>
      {rating && !choosing ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-body font-semibold text-fg" data-testid="your-rating">
            {ratingText(rating, bands)}
          </p>
          <button type="button" onClick={() => setChoosing(true)} disabled={!ready} className={cx(styles.SMALL_ACTION, "min-h-9 px-2 disabled:opacity-60")}>
            O’zgarish
          </button>
        </div>
      ) : choosing ? (
        <fieldset className="mt-4">
          <legend className="text-caption font-semibold text-fg">Darajani tanlang</legend>
          <ul className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {[...bands].reverse().map((band) => (
              <li key={band.band}>
                <PillAction onClick={() => void save({ agrees: false, band: band.band })} variant="quiet" disabled={!ready || busy} className="w-full">
                  {bandOptionLabel(band)}
                </PillAction>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setChoosing(false)} disabled={!ready} className={cx(styles.SMALL_ACTION, "mt-2 min-h-9 px-2")}>
            Bekor qilish
          </button>
        </fieldset>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2" data-testid="your-view-actions">
          <PillAction onClick={() => void save({ agrees: true })} variant="quiet" disabled={!ready || busy} className="w-full">
            Roziman
          </PillAction>
          <PillAction onClick={() => setChoosing(true)} variant="quiet" disabled={!ready || busy} className="w-full">
            Darajani tanlang
          </PillAction>
        </div>
      )}
      {demo && rating && <p className="mt-2 text-label text-fg-muted">Namuna rejimi. Hech narsa saqlanmadi.</p>}
      <Problem text={message} />
    </section>
  );
}

/* ---------------------------------------------------------------------------------------------- create class (T2) */

/** T2: the class name, the black "Sinf ochish"; then the code, large, and the black "Kodni nusxalash". */
export function CreateClassForm({ demo }: { demo: boolean }) {
  const classHref = (id: string) => teacherHref(teacherLinks.cls(id), { mock: demo, demoTeacher: true });
  const ready = useHydrated();
  const [name, setName] = useState("");
  const [created, setCreated] = useState<{ id: string; name: string; joinCode: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setMessage("Sinf nomini kiriting.");
    setBusy(true);
    setMessage(null);
    if (demo) setCreated({ id: "demo-class", name: name.trim(), joinCode: "DEMO42" });
    else {
      const result = await send("/api/teacher/classes", "POST", { name });
      if (result.ok) setCreated((result.data as { class: { id: string; name: string; joinCode: string } }).class);
      else setMessage(result.message);
    }
    setBusy(false);
  };

  if (created) {
    return (
      <div data-testid="class-created">
        <p className="text-caption text-fg-muted">{created.name}</p>
        <p className="mt-1 text-stat font-semibold tracking-[0.12em] text-fg" data-testid="join-code">
          {created.joinCode}
        </p>
        <p className="mt-2 text-body text-fg">O’quvchilar buni Hisob sahifasida kiritadi.</p>
        {demo && <p className="mt-1 text-label text-fg-muted">Namuna rejimi. Hech narsa saqlanmadi: bu namuna sinf kodi.</p>}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <PillAction
            onClick={() =>
              void navigator.clipboard.writeText(created.joinCode).then(
                () => setCopied("Nusxalandi."),
                () => setCopied("Qo’lda nusxalang: yuqoridagi kodni belgilang."),
              )
            }
            icon="layers"
          >
            Kodni nusxalash
          </PillAction>
          <Link href={classHref(created.id)} className={cx(styles.SMALL_ACTION, "min-h-9 px-2")}>
            Sinfni ochish
          </Link>
        </div>
        <p role="status" className="mt-2 min-h-4 text-label text-fg">
          {copied}
        </p>
      </div>
    );
  }
  return (
    <form method="post" onSubmit={(e) => void submit(e)} noValidate>
      <label htmlFor="class-name" className="text-caption font-semibold text-fg">
        Sinf nomi
      </label>
      <input
        id="class-name"
        name="name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={40}
        autoComplete="off"
        placeholder="masalan: B guruh"
        className={cx(FIELD, "mt-1")}
        disabled={!ready}
        aria-describedby={message ? "class-name-problem" : undefined}
      />
      <Problem text={message} id="class-name-problem" />
      <button
        type="submit"
        disabled={!ready || busy}
        className={cx("mt-5 inline-flex h-11 items-center justify-center rounded-full bg-primary text-on-primary px-6 text-body font-medium hover:bg-primary-hover disabled:opacity-60", styles.FOCUS_RING)}
      >
        Sinf ochish
      </button>
    </form>
  );
}


/* -------------------------------------------------------------------------------- the whole mock's level (T6, optional) */

/**
 * "Bu mock uchun sizning bahoingiz" (optional): the app's estimate, then Agree and Choose level, grey, the same size, side by
 * side (as on a part). Choose level lists Below B1, B1, B2, C1. Demo: the page only.
 */
export function MockLevelView({
  estimate,
  initial,
  url,
  demo,
}: {
  estimate: string | null;
  initial: TeacherMockRating | null;
  url: string;
  demo: boolean;
}) {
  const ready = useHydrated();
  const [rating, setRating] = useState<TeacherMockRating | null>(initial);
  const [choosing, setChoosing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (next: TeacherMockRating) => {
    setBusy(true);
    setMessage(null);
    if (demo) {
      setRating(next);
      setChoosing(false);
    } else {
      const result = await send(url, "PUT", next);
      if (result.ok) {
        setRating((result.data as { rating: TeacherMockRating }).rating);
        setChoosing(false);
      } else setMessage(result.message);
    }
    setBusy(false);
  };

  return (
    <section aria-labelledby="mock-level-title" className="rounded-card bg-card p-5 shadow-card sm:p-6" data-testid="mock-level-view">
      <h2 id="mock-level-title" className="text-title font-medium tracking-[-0.01em] text-fg">
        Bu mock uchun sizning bahoingiz
      </h2>
      <p className="mt-1 text-label text-fg-muted">Ixtiyoriy. Har bir qism bo’yicha darajangiz yuqorida.</p>
      <p className="mt-2 text-body text-fg" data-testid="mock-app-estimate">
        {estimate ? `CEFRO: ${estimate}` : "CEFRO: taxminiy baho hali tayyor emas"}
      </p>
      {rating && !choosing ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <p className="text-body font-semibold text-fg" data-testid="your-mock-rating">
            {rating.agrees ? "Siz: Roziman" : `Siz: ${rating.level}`}
          </p>
          <button type="button" onClick={() => setChoosing(true)} disabled={!ready} className={cx(styles.SMALL_ACTION, "min-h-9 px-2 disabled:opacity-60")}>
            O’zgarish
          </button>
        </div>
      ) : choosing ? (
        <fieldset className="mt-4">
          <legend className="text-caption font-semibold text-fg">Darajani tanlang</legend>
          <ul className="mt-2 grid grid-cols-2 gap-2">
            {MOCK_LEVELS.map((level) => (
              <li key={level}>
                <PillAction onClick={() => void save({ agrees: false, level })} variant="quiet" disabled={!ready || busy} className="w-full">
                  {level}
                </PillAction>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => setChoosing(false)} disabled={!ready} className={cx(styles.SMALL_ACTION, "mt-2 min-h-9 px-2")}>
            Bekor qilish
          </button>
        </fieldset>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <PillAction onClick={() => void save({ agrees: true })} variant="quiet" disabled={!ready || busy || !estimate} className="w-full">
            Roziman
          </PillAction>
          <PillAction onClick={() => setChoosing(true)} variant="quiet" disabled={!ready || busy} className="w-full">
            Darajani tanlang
          </PillAction>
        </div>
      )}
      {demo && rating && <p className="mt-2 text-label text-fg-muted">Namuna rejimi. Hech narsa saqlanmadi.</p>}
      <Problem text={message} />
    </section>
  );
}

/* ---------------------------------------------------------------------------- "Yozuvlarni ham ulashasizmi?" (Account, once) */

/**
 * The one-time card for a membership made on the first Share wording (Part 2 attempts only, no recordings). Nothing
 * changes until the student taps "Yozuvlarni ham ulashish"; "Hozir emas" keeps things as they are and the card is not shown
 * again. Both grey: the Account page keeps its own black button. Demo: the page only.
 */
export function ShareMoreCard({ memberId, teacherName, className, demo }: { memberId: string; teacherName: string; className: string; demo: boolean }) {
  const ready = useHydrated();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState<"asking" | "shared" | "declined">("asking");
  const [message, setMessage] = useState<string | null>(null);

  const answer = async (accept: boolean) => {
    setBusy(true);
    setMessage(null);
    if (demo) setState(accept ? "shared" : "declined");
    else {
      const result = await send(`/api/classes/${encodeURIComponent(memberId)}/${accept ? "upgrade" : "decline-upgrade"}`, "POST");
      if (result.ok) {
        setState(accept ? "shared" : "declined");
        router.refresh();
      } else setMessage(result.message);
    }
    setBusy(false);
  };

  if (state !== "asking") {
    return (
      <p role="status" className="mt-2 text-label text-fg" data-testid="share-more-done">
        {state === "shared" ? `Tayyor. ${teacherName} endi bundan keyingi barcha qismlar, mocklaringiz va yozuvlaringizni ham ko’radi.` : "Yaxshi. Hech narsa o’zgarmadi."}
        {demo && " Namuna rejimi: hech narsa saqlanmadi."}
      </p>
    );
  }
  return (
    <div className="mt-3 rounded-tile bg-well p-3" role="group" aria-labelledby={`share-more-${memberId}`} data-testid="share-more">
      <p id={`share-more-${memberId}`} className="text-body font-semibold text-fg">
        {UPGRADE_TEXT.title}
      </p>
      <p className="mt-1 text-body text-fg">{UPGRADE_TEXT.body}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <PillAction onClick={() => void answer(true)} variant="quiet" disabled={!ready || busy} className={className}>
          {UPGRADE_TEXT.accept}
        </PillAction>
        <PillAction onClick={() => void answer(false)} variant="quiet" disabled={!ready || busy} className={className}>
          {UPGRADE_TEXT.decline}
        </PillAction>
      </div>
      <Problem text={message} />
    </div>
  );
}


/* ------------------------------------------------------------------------------- class PIN (Account > Your classes) */

/**
 * "Class PIN: set / not set" and a small Set / Change PIN. The student types a new 4-digit PIN on their own device (the
 * only way to reset it: the teacher can't see or change it). Saving also clears a lock. `demo`: nothing is sent.
 */
export function ClassPinControl({ memberId, hasPin, demo }: { memberId: string; hasPin: boolean; demo: boolean }) {
  const ready = useHydrated();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [saved, setSaved] = useState(hasPin);
  const [message, setMessage] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!isPin(pin)) return setMessage(PIN_PROBLEM);
    setBusy(true);
    setMessage(null);
    if (demo) {
      setSaved(true);
      setOpen(false);
      setStatus("PIN saqlandi. Namuna rejimi: hech narsa saqlanmadi.");
    } else {
      const result = await send(`/api/classes/${encodeURIComponent(memberId)}/pin`, "PUT", { pin });
      if (result.ok) {
        setSaved(true);
        setOpen(false);
        setStatus("PIN saqlandi.");
        router.refresh();
      } else setMessage(result.message);
    }
    setPin("");
    setBusy(false);
  };

  return (
    <div className="mt-1" data-testid="class-pin-control">
      <p className="flex flex-wrap items-center gap-x-3 text-label text-fg-muted">
        <span>
          Sinf PIN’i: <span className="text-fg">{saved ? "o’rnatilgan" : "hali o’rnatilmagan"}</span>
        </span>
        {!open && (
          /* The padding gives a 36 px tap target without making the line tall (-my-2 takes it back). */
          <button type="button" onClick={() => setOpen(true)} disabled={!ready} className={cx(styles.SMALL_ACTION, "-my-2 py-2 underline underline-offset-4 disabled:opacity-60")} data-testid="class-pin-open">
            {saved ? "PIN’ni o’zgartirish" : "PIN o’rnatish"}
          </button>
        )}
      </p>
      {open && (
        <form method="post" onSubmit={(e) => void save(e)} noValidate className="mt-2 rounded-tile bg-well p-3" data-testid="class-pin-form">
          <label htmlFor={`pin-${memberId}`} className="text-caption font-semibold text-fg">
            Yangi 4 xonali PIN
          </label>
          <input
            id={`pin-${memberId}`}
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
            className={cx(FIELD, "mt-1 w-32 tracking-[0.3em]")}
            aria-describedby={`pin-note-${memberId}`}
          />
          <p id={`pin-note-${memberId}`} className="mt-1 text-label text-fg-muted">
            Uni ustozingiz noutbukida yozasiz. Ustozingiz uni ko’rmaydi.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <PillAction type="submit" variant="light" disabled={!ready || busy} className="min-h-9">
              PIN’ni saqlash
            </PillAction>
            <button type="button" onClick={() => { setOpen(false); setPin(""); setMessage(null); }} className={cx(styles.SMALL_ACTION, "min-h-9 px-2")}>
              Bekor qilish
            </button>
          </div>
          <Problem text={message} />
        </form>
      )}
      {/* Always in the page so a screen reader hears the message, but it takes no room until there is one. */}
      <p role="status" className={status ? "mt-1 text-label text-fg" : "sr-only"}>
        {status}
      </p>
    </div>
  );
}
