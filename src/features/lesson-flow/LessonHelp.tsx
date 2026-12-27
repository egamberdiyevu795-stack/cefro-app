"use client";

import { useEffect } from "react";
import { Icon, Notice, PillAction, cx } from "@/components/ds";
import { LogoMark } from "@/components/ds/LogoLockup";
import { PLACEHOLDER_COPY } from "@/content/lesson-flow/placeholder-copy";
import type { SpeechError } from "@/features/part2/speech";
import { useSpeak } from "@/features/part2/speech";
import type { RecorderErrorKind } from "@/features/speaking-practice/hooks/useAudioRecorder";

/*
 * What the lesson says when the microphone, the speech check or the voice does not work. Every message says what
 * happened and what to do, in Uzbek, and every one leaves a way through (tap to confirm, or speak anyway on the clock):
 * a lesson is never a dead end.
 */

/** How to allow the microphone again on Android Chrome (most students), the one place it is set. */
const ALLOW_MIC = "Ekranning eng tepasida, sayt nomi (cefro-app.vercel.app) yonidagi kichik belgini bosing → “Ruxsatlar” → “Mikrofon” → “Ruxsat berish”, keyin sahifani yangilang.";

/** The self-check card's first line when the microphone is blocked (the same words as the round's own message). Umid's wording, 20 Dec. */
export const SELF_CHECK_MIC_BLOCKED = `Mikrofonga ruxsat berilmagan, shuning uchun ovozingiz tekshirilmadi. ${ALLOW_MIC} Agar aytilgan ishlarni qila olmasangiz, hozircha nima qilganingizni o’zingiz belgilasangiz ham bo’ladi.`;

/** The speech check of a memorising round (StartRound): why it does not hear, and the tap-to-confirm way through. */
export function speechMessage(error: SpeechError | null, available: boolean, emptyTries: number): string | null {
  if (!available) return "Bu brauzer ovozni tekshira olmaydi. Har bir gapni ovoz chiqarib ayting va pastda belgilang. (Android’da Chrome’da ochsangiz, tekshiruv ishlaydi.)";
  switch (error) {
    case "denied":
      return `Mikrofonga ruxsat berilmagan. ${ALLOW_MIC} Hozircha har bir gapni ovoz chiqarib ayting va pastda belgilang.`;
    case "no-mic":
      return "Mikrofon topilmadi. Quloqchin yoki mikrofonni ulab, sahifani yangilang. Hozircha har bir gapni ovoz chiqarib ayting va pastda belgilang.";
    case "network":
    case "offline":
      // Not a dead end and not "this browser cannot": shown by NetworkStop (U-16, Qayta urinish + self-check).
      return null;
    case "unavailable":
      return "Ovoz tekshiruvi hozir ishlamayapti: internet sekin yoki uzilgan bo’lishi mumkin. Har bir gapni ovoz chiqarib ayting va pastda belgilang.";
    default:
      // Heard nothing: probably the microphone or the browser's speech service, not the student.
      return emptyTries >= 1 ? "Hech narsa eshitilmadi (mikrofon yoki brauzerning ovoz tekshiruvi ishlamadi). Har bir gapni ovoz chiqarib ayting va pastda belgilang." : null;
  }
}

/**
 * STT-1: the speech check lost the connection (twice) or the phone is offline. One plain message (U-16 placeholder),
 * "Qayta urinish" as the main action and the self-check as the second. `onSelfCheck` is omitted where the lesson has
 * no self-check to offer.
 */
export function NetworkStop({
  kind,
  onRetry,
  onSelfCheck,
  testId = "speech-network",
}: {
  kind: "network" | "offline";
  onRetry: () => void;
  onSelfCheck?: () => void;
  testId?: string;
}) {
  return (
    <div className="space-y-2" data-testid={testId} data-kind={kind}>
      <HelpNotice>{kind === "offline" ? PLACEHOLDER_COPY.offlineWarn : PLACEHOLDER_COPY.networkLost}</HelpNotice>
      <div className="flex flex-wrap items-center gap-2">
        <PillAction icon="retry" onClick={onRetry} testId={`${testId}-retry`}>
          {PLACEHOLDER_COPY.retry}
        </PillAction>
        {onSelfCheck && (
          <PillAction variant="light" icon="check" onClick={onSelfCheck} testId={`${testId}-selfcheck`}>
            {PLACEHOLDER_COPY.tapInstead}
          </PillAction>
        )}
      </div>
    </div>
  );
}

/** The recording of a whole answer (lessons 5 and 6): why the microphone did not open. The clock still counts. */
export function micMessage(kind: RecorderErrorKind): string {
  switch (kind) {
    case "permission_denied":
      return `Mikrofonga ruxsat berilmagan. ${ALLOW_MIC} Hozircha baribir gapiring: vaqt soat bo’yicha olinadi.`;
    case "no_microphone":
      return "Mikrofon topilmadi. Quloqchin yoki mikrofonni ulab, “To’xtatish” va “Qayta urinish” ni bosing. Hozircha baribir gapiring: vaqt soat bo’yicha olinadi.";
    case "unsupported":
      return "Bu brauzer ovoz yoza olmaydi (Chrome’da oching). Baribir gapiring: vaqt soat bo’yicha olinadi, so’zlarni esa o’zingiz belgilaysiz.";
    default:
      return "Mikrofon ishlamadi. Baribir gapiring: vaqt soat bo’yicha olinadi, so’zlarni esa o’zingiz belgilaysiz.";
  }
}

export function HelpNotice({ children, className, testId }: { children: React.ReactNode; className?: string; testId?: string }) {
  return (
    <Notice tone="status" className={cx("max-w-[95%] border-l-2 border-mark text-label", className)} data-testid={testId}>
      {children}
    </Notice>
  );
}

/**
 * "Tinglash" with the voice's state: "Yuklanmoqda…" until it starts (slow internet), "To’xtatish" while it speaks,
 * and a message when no voice came.
 */
export function SpeakButton({
  text,
  rate,
  size = "md",
  variant = "quiet",
  testId,
  stopRef,
  onProgress,
  children = "Tinglash",
}: {
  text: string;
  rate?: number;
  size?: "sm" | "md" | "lg";
  variant?: "quiet" | "light";
  testId?: string;
  /** Filled with this button's stop, so the screen can stop the voice (e.g. before "O’qish" listens). */
  stopRef?: React.RefObject<(() => void) | null>;
  /** The share (0–1) of the text read so far while the voice speaks, `null` when it does not: for highlighting the sentence being read. */
  onProgress?: (progress: number | null) => void;
  children?: string;
}) {
  const { state, progress, say, stop } = useSpeak();
  useEffect(() => {
    if (!stopRef) return;
    stopRef.current = stop;
    return () => {
      stopRef.current = null;
    };
  }, [stopRef, stop]);
  useEffect(() => {
    onProgress?.(state === "speaking" ? progress : null);
  }, [onProgress, state, progress]);
  const playing = state === "speaking" || state === "loading";
  return (
    <span className="inline-flex flex-col items-stretch gap-1">
      <PillAction size={size} variant={variant} icon={playing ? "stop" : "sound"} onClick={() => (playing ? stop() : say(text, rate))} testId={testId}>
        {state === "loading" ? "Yuklanmoqda…" : state === "speaking" ? "To’xtatish" : children}
      </PillAction>
      {state === "speaking" && (
        // The small progress line under the button while the voice reads.
        <span className="mx-3 block h-0.5 overflow-hidden rounded-full bg-line" aria-hidden="true" data-testid="speak-progress">
          <span className="block h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${Math.round(progress * 100)}%` }} />
        </span>
      )}
      {state === "failed" && (
        <span role="status" className="text-caption text-fg-muted" data-testid="speak-failed">
          Ovoz yuklanmadi. Internetni tekshirib, qayta bosing.
        </span>
      )}
    </span>
  );
}

/** The voice as one round button with only its icon (result page cards, 27 Dec). `label` says what it reads. */
export function SpeakIconButton({ text, rate, label, testId }: { text: string; rate?: number; label: string; testId?: string }) {
  const { state, say, stop } = useSpeak();
  const playing = state === "speaking" || state === "loading";
  return (
    <span className="inline-flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        data-testid={testId}
        aria-label={playing ? "To’xtatish" : label}
        aria-busy={state === "loading" || undefined}
        onClick={() => (playing ? stop() : say(text, rate))}
        className="inline-flex size-11 items-center justify-center rounded-full bg-well text-fg transition-[scale,background-color] duration-150 hover:bg-line active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        <Icon name={playing ? "stop" : "sound"} size={20} />
      </button>
      {state === "failed" && (
        <span role="status" className="max-w-40 text-right text-caption text-fg-muted">
          Ovoz yuklanmadi. Qayta bosing.
        </span>
      )}
    </span>
  );
}

/**
 * The small round slot to the left of every teacher message. A plain placeholder until the microphone symbol exists
 * (then only this component changes).
 */
export function TeacherAvatar({ hidden = false }: { hidden?: boolean }) {
  // Hidden: the slot stays (so the bubbles of a group line up) but no circle is drawn (review R4: the avatar sits on the
  // last bubble of a group only).
  return hidden ? <span className="size-7 shrink-0" aria-hidden="true" /> : (
    // The CEFRO mark (23 Dec; it was an empty grey circle). Umid's own photo can take its place here.
    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-card text-fg" aria-hidden="true" data-testid="teacher-avatar">
      <LogoMark className="size-4" />
    </span>
  );
}
