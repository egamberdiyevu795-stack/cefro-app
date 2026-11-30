"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Card, CardHeader, PillAction, Segmented, cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { DEFAULT_ROOM_LABEL, ROOM_LABEL_MAX_LENGTH, normaliseRoomLabel, type PaperMode } from "@/domain/teacher/exam-laptop";
import { examPartLabel, type ExamPartId } from "@/domain/speaking/exam-part";
import { teacherHref, teacherLinks } from "@/features/teacher/links";
import { laptopId as readLaptopId, rememberRoom } from "./laptop-id";

export interface StartExamProps {
  classId: string;
  className: string;
  /** The class mock already open (another laptop started it): this laptop joins it. */
  open: { id: string; title: string; paper: { part: ExamPartId; title: string }[] | null } | null;
  /** The "same paper" suggestion: one task per part nobody in the class has done. */
  suggestion: { part: ExamPartId; taskId: string; title: string }[];
  /** Mock mode: links keep `?mock=1&as=teacher`. (Plain data: a page can't hand a function to a client component.) */
  demo: boolean;
  /** Demo: the class mock the demo opens. */
  demoClassMockId?: string;
}

const FIELD = cx("h-11 w-full rounded-tile border border-fg-subtle bg-card px-3 text-body text-fg placeholder:text-fg-muted", styles.FOCUS_RING);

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
 * "Imtihon noutbukini boshlash": choose "same paper for everyone" (the app suggests 4 tasks nobody in the class has done) or "a different
 * paper for each student", name this laptop, and the laptop enters exam laptop mode (T7). When another laptop already opened
 * the class's mock, there is no choice to make: this laptop joins it with its own room label. The page's one black button.
 */
export function StartExam({ classId, className, open, suggestion, demo, demoClassMockId }: StartExamProps) {
  const ready = useHydrated();
  const router = useRouter();
  const [mode, setMode] = useState<PaperMode>("same");
  const [room, setRoom] = useState(open ? "2-xona" : DEFAULT_ROOM_LABEL);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const start = async (event: React.FormEvent) => {
    event.preventDefault();
    const label = normaliseRoomLabel(room);
    if (!label) return setMessage("Bu noutbukka nom bering, masalan: 2-xona.");
    setBusy(true);
    setMessage(null);
    let classMockId: string | null = null;
    if (demo) classMockId = open?.id ?? demoClassMockId ?? "demo-class-mock";
    else {
      const result = await post(`/api/teacher/classes/${encodeURIComponent(classId)}/exam`, { mode, tasks: !open && mode === "same" ? Object.fromEntries(suggestion.map((s) => [s.part, s.taskId])) : undefined, laptopId: readLaptopId(), room: label });
      if (result.ok) classMockId = (result.data as { classMock: { id: string } }).classMock.id;
      else setMessage(result.message);
    }
    if (classMockId) {
      rememberRoom(classMockId, label);
      router.push(teacherHref(teacherLinks.examLaptop(classId, classMockId, label), { mock: demo, demoTeacher: demo }));
    }
    setBusy(false);
  };

  return (
    // The form on the left and how the exam laptop runs beside it, as on the class page, so the right half is not empty.
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.44fr)] lg:items-start">
    <Card aria-labelledby="start-exam-title" data-testid="start-exam">
      <p className="text-caption text-fg-muted">{className}</p>
      <h1 id="start-exam-title" className="mt-1 text-title font-medium tracking-[-0.01em] text-fg">
        {open ? `Join ${open.title}` : "Imtihon noutbukini boshlash"}
      </h1>
      <p className="mt-2 text-body text-fg">
        {open
          ? "Bu sinf mockini boshqa noutbuk allaqachon boshlagan. Bu noutbuk unga qo’shiladi: boshqa noutbukda topshirayotgan o’quvchilarni bu yerda tanlab bo’lmaydi."
          : "Bu noutbukda bir vaqtda bitta o’quvchi to’liq mock topshiradi."}
      </p>
      <form method="post" onSubmit={(e) => void start(e)} noValidate className="mt-5">
        {!open && (
          <fieldset>
            <legend className="text-caption font-semibold text-fg">Qaysi variant?</legend>
            <div className="mt-2 space-y-2">
              <Segmented
                name="mode"
                options={[
                  { value: "same", label: "Bir xil variant" },
                  { value: "different", label: "Har xil variantlar" },
                ]}
                value={mode}
                onChange={setMode}
                disabled={!ready}
              />
              <p className="text-label text-fg-muted" aria-live="polite">
                {mode === "same" ? "Hamma bir xil to’rtta topshiriqni bajaradi, ularni sinfda hech kim qilmagan." : "Har bir o’quvchi yaqinda bajarmagan topshiriqlarni oladi."}
              </p>
            </div>
            {mode === "same" && (
              <ol className="mt-3 divide-y divide-line rounded-tile bg-well px-3" data-testid="suggested-paper" aria-label="Tavsiya etilgan variant">
                {suggestion.map((s) => (
                  <li key={s.part} className="flex min-h-9 items-center gap-3 py-1.5 text-body text-fg">
                    <span className="w-14 shrink-0 text-label font-semibold">{examPartLabel(s.part)}</span>
                    <span className="min-w-0">{s.title}</span>
                  </li>
                ))}
              </ol>
            )}
          </fieldset>
        )}
        {open?.paper && (
          <ol className="mt-1 divide-y divide-line rounded-tile bg-well px-3" aria-label="Variant">
            {open.paper.map((p) => (
              <li key={p.part} className="flex min-h-9 items-center gap-3 py-1.5 text-body text-fg">
                <span className="w-14 shrink-0 text-label font-semibold">{examPartLabel(p.part)}</span>
                <span className="min-w-0">{p.title}</span>
              </li>
            ))}
          </ol>
        )}
        <label htmlFor="room-label" className="mt-5 block text-caption font-semibold text-fg">
          Noutbuk nomi
        </label>
        <input id="room-label" value={room} onChange={(e) => setRoom(e.target.value)} maxLength={ROOM_LABEL_MAX_LENGTH} className={cx(FIELD, "mt-1 w-48")} disabled={!ready} aria-describedby="room-note" autoComplete="off" />
        <p id="room-note" className="mt-1 text-label text-fg-muted">
          Boshqa noutbuk ro’yxatida shunday ko’rinadi: &ldquo;Davom etmoqda ({room.trim() || "2-xona"})&rdquo;.
        </p>
        {message && (
          <p role="alert" className="mt-3 text-label text-fg">
            {message}
          </p>
        )}
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <PillAction type="submit" size="lg" icon="mic" disabled={!ready || busy}>
            {open ? "Qo’shilish va imtihon noutbukini boshlash" : "Imtihon noutbukini boshlash"}
          </PillAction>
          <Link href={teacherHref(teacherLinks.cls(classId), { mock: demo, demoTeacher: demo })} className={cx(styles.SMALL_ACTION, "min-h-9")}>
            Bekor qilish
          </Link>
        </div>
      </form>
    </Card>
    <Card aria-labelledby="how-title">
      <CardHeader id="how-title" title="Qanday o’tadi" />
      <ol className="flex list-decimal flex-col gap-2 pl-4 text-body text-fg-muted marker:text-fg-subtle">
        <li>Bu noutbuk hisobingizdan chiqadi va sinf ro’yxatini ko’rsatadi.</li>
        <li>Har bir o’quvchi ismini bosadi va sinf PIN’ini yozadi, shunda mocki o’z hisobiga saqlanadi.</li>
        <li>O’quvchi to’rtala qismni topshiradi; u tugatgach, keyingi o’quvchi boshlaydi.</li>
        <li>Imtihonni tugatish uchun shu noutbukda email va parolingizni yozasiz.</li>
      </ol>
    </Card>
    </div>
  );
}
