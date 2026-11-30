"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Card, CardHeader, cx } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { leftLabel, MAX_AMOUNT, type AccessChange, type AccessSettings, type Left } from "@/domain/access";
import { FIELD, FIELD_LABEL, QUIET_BUTTON, TEXT_BUTTON, errorMessage } from "@/features/account/fields";

/*
 * The admin panel's two working parts (app/admin/page.tsx): the owner's settings (the free amounts every account gets and
 * the support Telegram) and the student list (search by email or name, then give mocks, practice or retries). Every change goes
 * to /api/admin and is logged on the server; nothing here decides who may do what.
 */

export interface AdminStudent {
  id: string;
  name: string | null;
  email: string;
  role: "student" | "teacher";
  accessManager: boolean;
  owner: boolean;
  summary: {
    mocksLeft: Left;
    mocksStarted: number;
    practicePerDay: Left;
    practiceToday: number;
    retriesLeft: Left;
    retriesUsed: number;
    access: {
      mocksGranted: number;
      mocksUnlimited: boolean;
      practicePerDay: number | null;
      practiceUnlimited: boolean;
      retriesGranted: number;
      retriesUnlimited: boolean;
    };
  };
}

const NETWORK = "Bo’lmadi. Internetni tekshirib, qayta urinib ko’ring.";
const SMALL_FIELD = cx(FIELD, "max-w-[7rem]");

export function AdminSettings({ initial }: { initial: AccessSettings }) {
  const router = useRouter();
  const ready = useHydrated();
  const id = useId();
  const [freeMocks, setFreeMocks] = useState(String(initial.freeMocks));
  const [freePractice, setFreePractice] = useState(String(initial.freePracticePerDay));
  const [telegram, setTelegram] = useState(`@${initial.supportTelegram}`);
  const [freeRetries, setFreeRetries] = useState(String(initial.freeRetries));
  const [retriesPerMock, setRetriesPerMock] = useState(String(initial.retriesPerMock));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          freeMocks: Number(freeMocks),
          freePracticePerDay: Number(freePractice),
          supportTelegram: telegram,
          freeRetries: Number(freeRetries),
          retriesPerMock: Number(retriesPerMock),
        }),
      });
      if (!response.ok) return setMessage({ ok: false, text: await errorMessage(response) });
      setMessage({ ok: true, text: "Saqlandi. Hamma uchun darhol amal qiladi." });
      router.refresh();
    } catch {
      setMessage({ ok: false, text: NETWORK });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card aria-labelledby={`${id}-title`} data-testid="admin-settings">
      <CardHeader id={`${id}-title`} title="Hamma uchun bepul" />
      <p className="mb-4 text-label text-fg-muted">Har bir hisob shuni oladi. Alohida o’quvchiga ko’proq berish uchun pastdagi ro’yxatdan foydalaning.</p>
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="grid gap-1">
          <span className={FIELD_LABEL}>Bepul mocklar (har bir hisobga, bir marta)</span>
          <input type="number" inputMode="numeric" min={0} max={MAX_AMOUNT} value={freeMocks} onChange={(e) => setFreeMocks(e.target.value)} disabled={!ready || busy} className={SMALL_FIELD} data-testid="free-mocks" />
        </label>
        <label className="grid gap-1">
          <span className={FIELD_LABEL}>Bepul mashq javoblari (kuniga)</span>
          <input type="number" inputMode="numeric" min={0} max={MAX_AMOUNT} value={freePractice} onChange={(e) => setFreePractice(e.target.value)} disabled={!ready || busy} className={SMALL_FIELD} data-testid="free-practice" />
        </label>
        <label className="grid gap-1">
          <span className={FIELD_LABEL}>Bepul qayta urinishlar (har bir hisobga, bir marta)</span>
          <input type="number" inputMode="numeric" min={0} max={MAX_AMOUNT} value={freeRetries} onChange={(e) => setFreeRetries(e.target.value)} disabled={!ready || busy} className={SMALL_FIELD} data-testid="free-retries" />
        </label>
        <label className="grid gap-1">
          <span className={FIELD_LABEL}>Har bir boshlangan mock bilan qo’shiladigan qayta urinishlar</span>
          <input type="number" inputMode="numeric" min={0} max={MAX_AMOUNT} value={retriesPerMock} onChange={(e) => setRetriesPerMock(e.target.value)} disabled={!ready || busy} className={SMALL_FIELD} data-testid="retries-per-mock" />
        </label>
        <label className="grid gap-1">
          <span className={FIELD_LABEL}>Yordam uchun Telegram</span>
          <input type="text" value={telegram} onChange={(e) => setTelegram(e.target.value)} disabled={!ready || busy} className={FIELD} data-testid="support-telegram" />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!ready || busy} className={QUIET_BUTTON} data-testid="save-settings">
            {busy ? "Saqlanmoqda…" : "Saqlash"}
          </button>
          {message && (
            <p role={message.ok ? "status" : "alert"} className="text-label text-fg">
              {message.text}
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}

export function AdminStudents({ initial, isOwner, title = "O’quvchilar", searchable = true, testId = "admin-students" }: { initial: AdminStudent[]; isOwner: boolean; title?: string; searchable?: boolean; testId?: string }) {
  const id = useId();
  const ready = useHydrated();
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState(initial);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  return (
    <Card aria-labelledby={`${id}-title`} data-testid={testId}>
      <CardHeader id={`${id}-title`} title={title} />
      {searchable && (
        <label className="mb-3 grid gap-1">
          <span className={FIELD_LABEL}>Email yoki ism bo’yicha qidirish</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} disabled={!ready} placeholder="masalan: aziza yoki @gmail.com" className={FIELD} data-testid="admin-search" />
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
            <StudentItem key={row.id} row={row} isOwner={isOwner} onChange={(next) => setRows((all) => all.map((r) => (r.id === next.id ? next : r)))} />
          ))}
        </ul>
      )}
    </Card>
  );
}

function StudentItem({ row, isOwner, onChange }: { row: AdminStudent; isOwner: boolean; onChange: (row: AdminStudent) => void }) {
  const ready = useHydrated();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [amount, setAmount] = useState("1");
  const [retryAmount, setRetryAmount] = useState("1");
  const [perDay, setPerDay] = useState(row.summary.access.practicePerDay === null ? "" : String(row.summary.access.practicePerDay));
  const s = row.summary;

  async function send(change: AccessChange, done: string) {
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
      onChange(next);
      setPerDay(next.summary.access.practicePerDay === null ? "" : String(next.summary.access.practicePerDay));
      setMessage({ ok: true, text: done });
    } catch {
      setMessage({ ok: false, text: NETWORK });
    } finally {
      setBusy(false);
    }
  }

  const disabled = !ready || busy;
  const add = Number(amount);
  const addRetries = Number(retryAmount);
  return (
    <li className="py-3" data-testid="admin-student" data-email={row.email}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-body font-semibold text-fg">{row.name || row.email}</p>
          {row.name && <p className="break-all text-label text-fg-muted">{row.email}</p>}
          <p className="mt-1 flex flex-wrap gap-1.5 text-caption">
            {row.owner && <Badge>Egasi</Badge>}
            {row.accessManager && <Badge>Ruxsat beruvchi</Badge>}
            {row.role === "teacher" && <Badge>Ustoz</Badge>}
          </p>
          <p className="mt-1 text-label text-fg-muted" data-testid="student-access">
            Mock: <span className="font-medium text-fg">{leftLabel(s.mocksLeft)}</span> qoldi ({s.mocksStarted} ta ishlatilgan) · Bugun mashq:{" "}
            <span className="font-medium text-fg">
              {s.practiceToday}/{s.practicePerDay === "unlimited" ? "∞" : s.practicePerDay}
            </span>{" "}
            · Qayta urinish: <span className="font-medium text-fg">{leftLabel(s.retriesLeft)}</span> qoldi ({s.retriesUsed} ta ishlatilgan)
          </p>
        </div>
        <button type="button" onClick={() => setOpen((v) => !v)} disabled={!ready} aria-expanded={open} className={TEXT_BUTTON} data-testid="student-open">
          {open ? "Yopish" : "Ruxsat berish"}
        </button>
      </div>
      {open && (
        <div className="mt-3 grid gap-4 rounded-2xl bg-well p-3">
          <div className="grid gap-2">
            <p className={FIELD_LABEL}>Mock qo’shish</p>
            <div className="flex flex-wrap items-center gap-2">
              {[1, 5, 10].map((n) => (
                <button key={n} type="button" disabled={disabled} onClick={() => void send({ addMocks: n }, `${n} ta mock qo’shildi.`)} className={QUIET_BUTTON} data-testid={`add-mocks-${n}`}>
                  +{n}
                </button>
              ))}
              <input type="number" inputMode="numeric" aria-label="Mocklar soni (manfiy son olib tashlaydi)" value={amount} onChange={(e) => setAmount(e.target.value)} disabled={disabled} className={SMALL_FIELD} />
              <button type="button" disabled={disabled || !Number.isInteger(add) || add === 0} onClick={() => void send({ addMocks: add }, add > 0 ? `${add} ta mock qo’shildi.` : `${-add} ta mock olib tashlandi.`)} className={QUIET_BUTTON}>
                {add < 0 ? "Olib tashlash" : "Qo’shish"}
              </button>
            </div>
            <Toggle checked={s.access.mocksUnlimited} disabled={disabled} label="Cheksiz mock" onChange={(v) => void send({ mocksUnlimited: v }, v ? "Endi mock cheksiz." : "Mock cheksiz emas.")} />
          </div>
          <div className="grid gap-2">
            <p className={FIELD_LABEL}>Kunlik mashq (bo’sh: hamma uchun bepul miqdor)</p>
            <div className="flex flex-wrap items-center gap-2">
              <input type="number" inputMode="numeric" min={0} max={MAX_AMOUNT} aria-label="Kunlik mashq javoblari" value={perDay} onChange={(e) => setPerDay(e.target.value)} disabled={disabled} className={SMALL_FIELD} data-testid="practice-per-day" />
              <button
                type="button"
                disabled={disabled}
                onClick={() => void send({ practicePerDay: perDay.trim() === "" ? null : Number(perDay) }, perDay.trim() === "" ? "Bepul miqdorga qaytarildi." : `Kuniga ${perDay} ta mashq.`)}
                className={QUIET_BUTTON}
              >
                Saqlash
              </button>
            </div>
            <Toggle checked={s.access.practiceUnlimited} disabled={disabled} label="Cheksiz mashq" onChange={(v) => void send({ practiceUnlimited: v }, v ? "Endi mashq cheksiz." : "Mashq cheksiz emas.")} />
          </div>
          <div className="grid gap-2">
            <p className={FIELD_LABEL}>Qayta urinish qo’shish (“Shu maqsad bilan qayta urinish”)</p>
            <div className="flex flex-wrap items-center gap-2">
              {[1, 4, 10].map((n) => (
                <button key={n} type="button" disabled={disabled} onClick={() => void send({ addRetries: n }, `${n} ta qayta urinish qo’shildi.`)} className={QUIET_BUTTON} data-testid={`add-retries-${n}`}>
                  +{n}
                </button>
              ))}
              <input type="number" inputMode="numeric" aria-label="Qayta urinishlar soni (manfiy son olib tashlaydi)" value={retryAmount} onChange={(e) => setRetryAmount(e.target.value)} disabled={disabled} className={SMALL_FIELD} />
              <button
                type="button"
                disabled={disabled || !Number.isInteger(addRetries) || addRetries === 0}
                onClick={() => void send({ addRetries }, addRetries > 0 ? `${addRetries} ta qayta urinish qo’shildi.` : `${-addRetries} ta qayta urinish olib tashlandi.`)}
                className={QUIET_BUTTON}
              >
                {addRetries < 0 ? "Olib tashlash" : "Qo’shish"}
              </button>
            </div>
            <Toggle checked={s.access.retriesUnlimited} disabled={disabled} label="Cheksiz qayta urinish" onChange={(v) => void send({ retriesUnlimited: v }, v ? "Endi qayta urinish cheksiz." : "Qayta urinish cheksiz emas.")} />
          </div>
          {isOwner && !row.owner && (
            <Toggle
              checked={row.accessManager}
              disabled={disabled}
              label="Boshqalarga ruxsat bera oladi"
              onChange={(v) => void send({ accessManager: v }, v ? "Endi u ham ruxsat bera oladi." : "Endi u ruxsat bera olmaydi.")}
            />
          )}
          {message && (
            <p role={message.ok ? "status" : "alert"} className="text-label text-fg">
              {message.text}
            </p>
          )}
        </div>
      )}
    </li>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full bg-well px-2 py-0.5 font-medium text-fg">{children}</span>;
}

function Toggle({ checked, disabled, label, onChange }: { checked: boolean; disabled: boolean; label: string; onChange: (value: boolean) => void }) {
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2 text-label text-fg">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="size-4 shrink-0 accent-primary" />
      {label}
    </label>
  );
}
