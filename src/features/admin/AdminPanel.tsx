"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Card, CardHeader, PillAction, cx } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { MAX_AMOUNT, type AccessChange, type AccessSettings, type Left } from "@/domain/access";
import { FIELD, FIELD_LABEL, QUIET_BUTTON, errorMessage } from "@/features/account/fields";

/*
 * The admin panel's working parts (app/admin/page.tsx): the owner's settings and the student list.
 *
 * Rules (redesign of 30 Nov, after the owner found the first version hard to use on his phone):
 *  - Nothing changes on a tap. Every change is a DRAFT inside one form; one black "Saqlash" sends it all as one change
 *    (one line in "Oxirgi o’zgarishlar"). It is disabled until something changed and while saving, so it cannot be
 *    pressed twice; after saving the draft resets, so pressing again does nothing.
 *  - Only one student is open at a time (one black button on the screen). Closing or opening another with unsaved
 *    changes asks first.
 *  - Numbers only: no "unlimited" anywhere (owner's decision, 30 Nov).
 *  - Every number says what it means and what it will be after saving ("Hozir 4 ta → saqlansa 9 ta").
 * Every change goes to /api/admin and is checked and logged on the server.
 */

export interface AdminStudent {
  id: string;
  name: string | null;
  email: string;
  role: "student" | "teacher";
  accessManager: boolean;
  /** "AI baholi 7-dars" is on for this account. */
  lesson7Ai?: boolean;
  owner: boolean;
  /** The 8-character code the student sends on Telegram (profile page). */
  userCode?: string;
  summary: {
    mocksLeft: Left;
    mocksStarted: number;
    practicePerDay: Left;
    practiceToday: number;
    retriesLeft?: Left;
    retriesUsed?: number;
    access: { mocksGranted: number; practicePerDay: number | null };
  };
}

const NETWORK = "Bo’lmadi. Internetni tekshirib, qayta urinib ko’ring.";
const UNSAVED = "Saqlanmagan o’zgarishlar bor. Ularni bekor qilib yopilsinmi?";
const NUMBER_FIELD = cx(FIELD, "max-w-[6.5rem] text-center tabular-nums");
/** A quiet pill that reads as a button on the grey editor panel (white fill, thin outline). */
const PANEL_BUTTON = cx(QUIET_BUTTON, "bg-card ring-1 ring-line hover:bg-well");

const count = (left: Left | undefined) => (left === undefined ? "—" : left === "unlimited" ? "∞" : String(left));
const numberOf = (left: Left | undefined) => (typeof left === "number" ? left : 0);

/* ---------------------------------------------------------------------------------------------------- settings */

export function AdminSettings({ initial }: { initial: AccessSettings }) {
  const router = useRouter();
  const ready = useHydrated();
  const id = useId();
  const [saved, setSaved] = useState(initial);
  const [freeMocks, setFreeMocks] = useState(String(initial.freeMocks));
  const [freePractice, setFreePractice] = useState(String(initial.freePracticePerDay));
  const [telegram, setTelegram] = useState(`@${initial.supportTelegram}`);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const dirty = freeMocks !== String(saved.freeMocks) || freePractice !== String(saved.freePracticePerDay) || telegram !== `@${saved.supportTelegram}`;

  async function save() {
    if (busy || !dirty) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ freeMocks: Number(freeMocks), freePracticePerDay: Number(freePractice), supportTelegram: telegram }),
      });
      if (!response.ok) return setMessage({ ok: false, text: await errorMessage(response) });
      const next = ((await response.json()) as { settings: AccessSettings }).settings;
      setSaved(next);
      setTelegram(`@${next.supportTelegram}`);
      setMessage({ ok: true, text: "Saqlandi. Hamma uchun darhol amal qiladi." });
      router.refresh();
    } catch {
      setMessage({ ok: false, text: NETWORK });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      noValidate
      aria-labelledby={`${id}-title`}
      className="grid gap-4"
      data-testid="admin-settings"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <p id={`${id}-title`} className="text-label text-fg-muted">
        Har bir yangi hisob shuni oladi. Bitta o’quvchiga ko’proq berish uchun uni “O’quvchilar”da toping.
      </p>
      <label className="grid gap-1">
        <span className={FIELD_LABEL}>Bepul mock (har bir hisobga, bir marta)</span>
        <input type="number" inputMode="numeric" min={0} max={MAX_AMOUNT} value={freeMocks} onChange={(e) => setFreeMocks(e.target.value)} disabled={!ready || busy} className={NUMBER_FIELD} data-testid="free-mocks" />
      </label>
      <label className="grid gap-1">
        <span className={FIELD_LABEL}>Bepul mashq javoblari (har kuni)</span>
        <input type="number" inputMode="numeric" min={0} max={MAX_AMOUNT} value={freePractice} onChange={(e) => setFreePractice(e.target.value)} disabled={!ready || busy} className={NUMBER_FIELD} data-testid="free-practice" />
      </label>
      <label className="grid gap-1">
        <span className={FIELD_LABEL}>Yordam uchun Telegram (o’quvchilar shu manzilga yozadi)</span>
        <input type="text" value={telegram} onChange={(e) => setTelegram(e.target.value)} disabled={!ready || busy} className={FIELD} data-testid="support-telegram" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={!ready || busy || !dirty} className={QUIET_BUTTON} data-testid="save-settings">
          {busy ? "Saqlanmoqda…" : "Sozlamalarni saqlash"}
        </button>
        {message && (
          <p role={message.ok ? "status" : "alert"} className="text-label text-fg">
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}

/* ---------------------------------------------------------------------------------------------------- students */

export function AdminStudents({
  initial,
  isOwner,
  title = "O’quvchilar",
  searchable = true,
  testId = "admin-students",
}: {
  initial: AdminStudent[];
  isOwner: boolean;
  title?: string;
  searchable?: boolean;
  testId?: string;
}) {
  const id = useId();
  const ready = useHydrated();
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState(initial);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const dirtyRef = useRef(false);
  const first = useRef(true);

  useEffect(() => {
    if (!searchable) return;
    if (first.current) {
      first.current = false;
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setError(null);
      try {
        const response = await fetch(`/api/admin/users?q=${encodeURIComponent(query)}`, { credentials: "same-origin", signal: controller.signal });
        if (!response.ok) return setError(await errorMessage(response));
        setRows(((await response.json()) as { results: AdminStudent[] }).results);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError(NETWORK);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchable]);

  /** Opening another student or closing this one: unsaved changes are never lost silently. */
  function toggle(rowId: string) {
    if (dirtyRef.current && !window.confirm(UNSAVED)) return;
    dirtyRef.current = false;
    setOpenId((current) => (current === rowId ? null : rowId));
  }

  return (
    <Card aria-labelledby={`${id}-title`} data-testid={testId}>
      <CardHeader id={`${id}-title`} title={title} />
      {searchable && (
        <label className="mb-3 grid gap-1">
          <span className={FIELD_LABEL}>Email, ism yoki foydalanuvchi kodi (8 belgi)</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={!ready}
            placeholder="masalan: aziza, @gmail.com yoki ab12cd34"
            className={cx(FIELD, "max-w-none")}
            data-testid="admin-search"
          />
        </label>
      )}
      {error && (
        <p role="alert" className="mb-2 text-label text-fg">
          {error}
        </p>
      )}
      <p className="sr-only" role="status">
        {searching ? "Qidirilmoqda…" : `${rows.length} ta hisob`}
      </p>
      {rows.length === 0 ? (
        <p className="text-label text-fg-muted">{searchable && query ? "Hech kim topilmadi." : "Hali hech kim yo’q."}</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <StudentItem
              key={row.id}
              row={row}
              isOwner={isOwner}
              open={openId === row.id}
              onToggle={() => toggle(row.id)}
              onDirty={(dirty) => {
                dirtyRef.current = dirty;
              }}
              onChange={(next) => setRows((all) => all.map((r) => (r.id === next.id ? next : r)))}
            />
          ))}
        </ul>
      )}
    </Card>
  );
}

function StudentItem({
  row,
  isOwner,
  open,
  onToggle,
  onDirty,
  onChange,
}: {
  row: AdminStudent;
  isOwner: boolean;
  open: boolean;
  onToggle: () => void;
  onDirty: (dirty: boolean) => void;
  onChange: (row: AdminStudent) => void;
}) {
  const ready = useHydrated();
  const s = row.summary;
  return (
    <li className="py-4" data-testid="admin-student" data-email={row.email}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-body font-semibold text-fg">{row.name || row.email}</p>
          {/* Plain text: iOS would otherwise turn the address into an underlined mail link. */}
          {row.name && <p className="break-all text-label text-fg-muted">{row.email.replace("@", "​@")}</p>}
          {(row.owner || row.accessManager || row.lesson7Ai || row.role === "teacher" || row.userCode) && (
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-caption">
              {row.owner && <Badge>Egasi</Badge>}
              {row.accessManager && <Badge>Ruxsat beruvchi</Badge>}
              {row.lesson7Ai && <Badge>AI baholi 7-dars</Badge>}
              {row.role === "teacher" && <Badge>Ustoz</Badge>}
              {row.userCode && <span className="font-mono text-fg-muted">Kod: {row.userCode}</span>}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onToggle}
          disabled={!ready}
          aria-expanded={open}
          className={cx(QUIET_BUTTON, "h-9 shrink-0 px-4 text-label")}
          data-testid="student-open"
        >
          {open ? "Yopish" : "O’zgartirish"}
        </button>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-2" data-testid="student-access">
        <Stat label="Mock qoldi" value={count(s.mocksLeft)} hint={`${s.mocksStarted} ta ishlatilgan`} />
        <Stat label="Qayta urinish" value={count(s.retriesLeft)} hint={s.retriesUsed === undefined ? undefined : `${s.retriesUsed} ta ishlatilgan`} />
        <Stat label="Bugungi mashq" value={`${s.practiceToday} / ${count(s.practicePerDay)}`} hint={s.access.practicePerDay === null ? "bepul miqdor" : "alohida son"} />
      </dl>
      {open && <StudentEditor row={row} isOwner={isOwner} onDirty={onDirty} onChange={onChange} onClose={onToggle} />}
    </li>
  );
}

function StudentEditor({
  row,
  isOwner,
  onDirty,
  onChange,
  onClose,
}: {
  row: AdminStudent;
  isOwner: boolean;
  onDirty: (dirty: boolean) => void;
  onChange: (row: AdminStudent) => void;
  onClose: () => void;
}) {
  const ready = useHydrated();
  const id = useId();
  const s = row.summary;
  const ownPractice = s.access.practicePerDay;
  const [mocks, setMocks] = useState(0);
  const [retries, setRetries] = useState(0);
  const [practiceMode, setPracticeMode] = useState<"free" | "own">(ownPractice === null ? "free" : "own");
  const [practice, setPractice] = useState(ownPractice === null ? "" : String(ownPractice));
  const [manager, setManager] = useState(row.accessManager);
  const [lesson7Ai, setLesson7Ai] = useState(row.lesson7Ai ?? false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const practiceNumber = Number(practice);
  const practiceValid = practiceMode === "free" || (practice.trim() !== "" && Number.isInteger(practiceNumber) && practiceNumber >= 0 && practiceNumber <= MAX_AMOUNT);
  const nextPractice = practiceMode === "free" ? null : practiceNumber;
  const practiceChanged = practiceValid && nextPractice !== ownPractice;
  const change: AccessChange = {
    ...(mocks !== 0 ? { addMocks: mocks } : {}),
    ...(retries !== 0 ? { addRetries: retries } : {}),
    ...(practiceChanged ? { practicePerDay: nextPractice } : {}),
    ...(isOwner && !row.owner && manager !== row.accessManager ? { accessManager: manager } : {}),
    ...(isOwner && lesson7Ai !== (row.lesson7Ai ?? false) ? { lesson7Ai } : {}),
  };
  const dirty = Object.keys(change).length > 0 || (practiceMode === "own" && !practiceValid);

  useEffect(() => {
    onDirty(dirty);
  }, [dirty, onDirty]);

  async function save() {
    if (busy || !practiceValid || Object.keys(change).length === 0) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(row.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(change),
      });
      if (!response.ok) return setMessage({ ok: false, text: await errorMessage(response) });
      const next = ((await response.json()) as { user: AdminStudent }).user;
      onChange({ ...next, userCode: next.userCode ?? row.userCode });
      setMessage({ ok: true, text: `Saqlandi: ${summaryOf(change)}.` });
      setMocks(0);
      setRetries(0);
      setManager(next.accessManager);
      setLesson7Ai(next.lesson7Ai ?? false);
    } catch {
      setMessage({ ok: false, text: NETWORK });
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setMocks(0);
    setRetries(0);
    setPracticeMode(ownPractice === null ? "free" : "own");
    setPractice(ownPractice === null ? "" : String(ownPractice));
    setManager(row.accessManager);
    setLesson7Ai(row.lesson7Ai ?? false);
    setMessage(null);
  }

  const disabled = !ready || busy;
  return (
    <form
      noValidate
      aria-labelledby={`${id}-title`}
      className="mt-4 grid gap-5 rounded-2xl bg-well p-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      data-testid="student-editor"
    >
      <p id={`${id}-title`} className="text-label text-fg-muted">
        O’zgarishlar faqat “Saqlash”ni bosganingizda kuchga kiradi.
      </p>

      <AmountField
        label="Mock qo’shish"
        help="Telegram orqali to’lov qilgan o’quvchiga. Minus bilan olib tashlanadi."
        value={mocks}
        onChange={setMocks}
        quick={[1, 5, 10]}
        now={numberOf(s.mocksLeft)}
        disabled={disabled}
        testId="mocks"
      />

      <AmountField
        label="Qayta urinish qo’shish"
        help="Mock natijasidagi “Shu maqsad bilan qayta urinish” uchun. Har bir mock bilan 1 tasi bepul keladi."
        value={retries}
        onChange={setRetries}
        quick={[1, 4, 10]}
        now={numberOf(s.retriesLeft)}
        disabled={disabled}
        testId="retries"
      />

      <fieldset className="grid gap-2">
        <legend className="mb-1 text-label font-semibold text-fg">Kunlik mashq javoblari</legend>
        <label className="flex min-h-9 cursor-pointer items-center gap-2 text-label text-fg">
          <input type="radio" name={`${id}-practice`} checked={practiceMode === "free"} onChange={() => setPracticeMode("free")} disabled={disabled} className="size-4 accent-primary" />
          Hamma uchun bepul miqdor
        </label>
        <label className="flex min-h-9 cursor-pointer flex-wrap items-center gap-2 text-label text-fg">
          <input type="radio" name={`${id}-practice`} checked={practiceMode === "own"} onChange={() => setPracticeMode("own")} disabled={disabled} className="size-4 accent-primary" />
          Alohida son:
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={MAX_AMOUNT}
            aria-label="Kuniga nechta mashq javobi"
            value={practice}
            onFocus={() => setPracticeMode("own")}
            onChange={(e) => {
              setPracticeMode("own");
              setPractice(e.target.value);
            }}
            disabled={disabled}
            className={NUMBER_FIELD}
            data-testid="practice-per-day"
          />
          <span className="text-fg-muted">ta kuniga</span>
        </label>
        {practiceMode === "own" && !practiceValid && <p className="text-label text-fg">0 dan {MAX_AMOUNT} gacha butun son yozing.</p>}
      </fieldset>

      {isOwner && !row.owner && (
        <label className="flex min-h-9 cursor-pointer items-start gap-2 text-label text-fg">
          <input type="checkbox" checked={manager} onChange={(e) => setManager(e.target.checked)} disabled={disabled} className="mt-0.5 size-4 shrink-0 accent-primary" />
          <span>
            Ruxsat beruvchi
            <span className="block text-fg-muted">Boshqa o’quvchilarga mock, qayta urinish va mashq bera oladi.</span>
          </span>
        </label>
      )}

      {isOwner && (
        <label className="flex min-h-9 cursor-pointer items-start gap-2 text-label text-fg">
          <input type="checkbox" checked={lesson7Ai} onChange={(e) => setLesson7Ai(e.target.checked)} disabled={disabled} className="mt-0.5 size-4 shrink-0 accent-primary" data-testid="lesson7-ai" />
          <span>
            AI baholi 7-dars
            <span className="block text-fg-muted">Part 1.1 va 1.2 ning 7-darsi javobni AI bilan baholaydi (har biri bitta pullik so’rov).</span>
          </span>
        </label>
      )}

      {message && (
        <p role={message.ok ? "status" : "alert"} className="text-label font-medium text-fg" data-testid="student-message">
          {message.text}
        </p>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <PillAction type="submit" disabled={disabled || !dirty || !practiceValid} className="w-full sm:w-auto" testId="student-save">
          {busy ? "Saqlanmoqda…" : "Saqlash"}
        </PillAction>
        {dirty ? (
          <button type="button" onClick={reset} disabled={disabled} className={cx(QUIET_BUTTON, "w-full sm:w-auto")}>
            Bekor qilish
          </button>
        ) : (
          <button type="button" onClick={onClose} disabled={disabled} className={cx(QUIET_BUTTON, "w-full sm:w-auto")}>
            Yopish
          </button>
        )}
      </div>
    </form>
  );
}

/** A signed amount to add (minus takes back): − / number / +, quick-add chips, and what the balance will be. */
function AmountField({
  label,
  help,
  value,
  onChange,
  quick,
  now,
  disabled,
  testId,
}: {
  label: string;
  help: string;
  value: number;
  onChange: (value: number) => void;
  quick: readonly number[];
  now: number;
  disabled: boolean;
  testId: string;
}) {
  const id = useId();
  const clamp = (n: number) => Math.max(-MAX_AMOUNT, Math.min(MAX_AMOUNT, n));
  const after = Math.max(0, now + value);
  return (
    <div className="grid gap-2" role="group" aria-labelledby={`${id}-label`}>
      <p id={`${id}-label`} className="text-label font-semibold text-fg">
        {label}
      </p>
      <p className="-mt-1 text-caption text-fg-muted">{help}</p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={disabled} onClick={() => onChange(clamp(value - 1))} className={cx(PANEL_BUTTON, "w-11 px-0")} aria-label={`${label}: bittaga kamaytirish`}>
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          value={value === 0 ? "" : String(value)}
          placeholder="0"
          onChange={(e) => {
            const n = Number(e.target.value);
            onChange(e.target.value.trim() === "" || !Number.isFinite(n) ? 0 : clamp(Math.trunc(n)));
          }}
          disabled={disabled}
          aria-label={`${label}: soni (minus olib tashlaydi)`}
          className={NUMBER_FIELD}
          data-testid={`${testId}-amount`}
        />
        <button type="button" disabled={disabled} onClick={() => onChange(clamp(value + 1))} className={cx(PANEL_BUTTON, "w-11 px-0")} aria-label={`${label}: bittaga oshirish`}>
          +
        </button>
        <span aria-hidden="true" className="mx-1 h-6 w-px bg-line" />
        {quick.map((n) => (
          <button key={n} type="button" disabled={disabled} onClick={() => onChange(clamp(value + n))} className={cx(PANEL_BUTTON, "px-3")} data-testid={`${testId}-quick-${n}`}>
            +{n}
          </button>
        ))}
      </div>
      <p className="text-caption text-fg-muted" aria-live="polite" data-testid={`${testId}-preview`}>
        Hozir: <span className="font-medium text-fg">{now} ta</span>
        {value !== 0 && (
          <>
            {" "}
            → saqlansa: <span className="font-semibold text-fg">{after} ta</span> ({value > 0 ? `+${value}` : value})
          </>
        )}
      </p>
    </div>
  );
}

function summaryOf(change: AccessChange): string {
  const parts: string[] = [];
  if (change.addMocks) parts.push(`${change.addMocks > 0 ? "+" : ""}${change.addMocks} mock`);
  if (change.addRetries) parts.push(`${change.addRetries > 0 ? "+" : ""}${change.addRetries} qayta urinish`);
  if (change.practicePerDay !== undefined) parts.push(change.practicePerDay === null ? "kunlik mashq: bepul miqdor" : `kunlik mashq: ${change.practicePerDay} ta`);
  if (change.accessManager !== undefined) parts.push(change.accessManager ? "ruxsat beruvchi qilindi" : "ruxsat beruvchilikdan olindi");
  if (change.lesson7Ai !== undefined) parts.push(change.lesson7Ai ? "AI baholi 7-dars yoqildi" : "AI baholi 7-dars o’chirildi");
  return parts.join(", ");
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 rounded-tile bg-well px-3 py-2">
      <dt className="text-caption text-fg-muted">{label}</dt>
      <dd className="text-body font-semibold tabular-nums text-fg">{value}</dd>
      {hint && <dd className="text-caption text-fg-muted">{hint}</dd>}
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-well px-2 py-0.5 font-medium text-fg">{children}</span>;
}
