"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon, PillAction, Segmented, cx, styles } from "@/components/ds";
import { ADMIN_COPY } from "@/content/copy/admin";
import { onVoiceButton, setVoiceButton, voiceButtonOn } from "./voice-switch";
import { clock } from "./voice-wave";

const copy = ADMIN_COPY.voice;

export type VoiceMode = "hold" | "auto";
export type Reply = { id: number; name: string; sound: AudioBuffer; data: ArrayBuffer; text: string };

/** What the owner prepares before filming: how it listens, the exam question on top, and Cefro's answers in order. */
export function VoiceSetup({
  open,
  onClose,
  mode,
  onMode,
  question,
  onQuestion,
  replies,
  onReplies,
  onFile,
  onRecord,
  recording,
  error,
}: {
  open: boolean;
  onClose: () => void;
  mode: VoiceMode;
  onMode: (mode: VoiceMode) => void;
  /** Null in the panel over a page: the page shows its own question. */
  question: string | null;
  onQuestion: (text: string) => void;
  replies: readonly Reply[];
  onReplies: (next: Reply[]) => void;
  onFile: (file: File) => void;
  onRecord: () => void;
  recording: boolean;
  error: string | null;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [picker, setPicker] = useState(0);
  const everywhere = useSyncExternalStore(onVoiceButton, voiceButtonOn, () => false);
  useEffect(() => {
    const el = dialog.current;
    if (open && !el?.open) el?.showModal();
    if (!open && el?.open) el.close();
  }, [open]);
  const field = cx("w-full rounded-tile border border-line bg-card px-3 py-2.5 text-lead text-fg placeholder:text-fg-muted", styles.FOCUS_RING);
  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      aria-labelledby="voice-setup-title"
      data-testid="voice-setup"
      className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-t-card bg-card p-5 font-ui text-fg backdrop:bg-fg/40 md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:rounded-card"
    >
      <h2 id="voice-setup-title" className="text-title font-medium">
        {copy.setup}
      </h2>
      <div className="mt-4 grid gap-5">
        <fieldset>
          <legend className="mb-2 text-label font-medium">{copy.mode}</legend>
          <Segmented
            name="voice-mode"
            value={mode}
            onChange={(value) => onMode(value)}
            options={[
              { value: "hold" as VoiceMode, label: copy.modeHold },
              { value: "auto", label: copy.modeAuto },
            ]}
          />
          <p className="mt-2 text-label text-fg-muted">{mode === "hold" ? copy.modeHoldNote : copy.modeAutoNote}</p>
        </fieldset>
        {question !== null && (
        <label className="grid gap-2 text-label font-medium">
          {copy.question}
          <textarea rows={2} value={question} onChange={(e) => onQuestion(e.target.value)} className={field} data-testid="voice-question-input" />
        </label>
        )}
        <div>
          <p className="text-label font-medium">{copy.replies}</p>
          <p className="mt-1 text-label text-fg-muted">{copy.repliesNote}</p>
          <ol className="mt-3 grid gap-3">
            {replies.map((reply, i) => (
              <li key={reply.id} className="rounded-tile bg-well p-3" data-testid="voice-reply">
                <div className="flex items-center justify-between gap-2 text-label">
                  <span className="min-w-0 truncate font-medium">
                    {i + 1}. {reply.name} · {clock(reply.sound.duration * 1000)}
                  </span>
                  <button type="button" onClick={() => onReplies(replies.filter((r) => r.id !== reply.id))} className={cx(styles.SMALL_ACTION, "min-h-11 px-1")}>
                    {copy.remove}
                  </button>
                </div>
                <textarea
                  rows={2}
                  aria-label={copy.caption(i + 1)}
                  placeholder={copy.captionHint}
                  value={reply.text}
                  onChange={(e) => onReplies(replies.map((r) => (r.id === reply.id ? { ...r, text: e.target.value } : r)))}
                  className={field}
                />
              </li>
            ))}
          </ol>
          <div className="mt-3 flex flex-wrap gap-2">
            <PillAction variant="quiet" size="md" icon="mic" onClick={onRecord} testId="voice-record">
              {recording ? copy.recordStop : copy.record}
            </PillAction>
            <label className={cx(styles.PILL_QUIET, "cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent")}>
              {copy.choose}
              <input
                key={picker}
                type="file"
                accept="audio/*"
                className="sr-only"
                data-testid="voice-file"
                onChange={(e) => {
                  const picked = e.target.files?.[0];
                  if (picked) onFile(picked);
                  setPicker((n) => n + 1); // the same file can be chosen again
                }}
              />
            </label>
          </div>
          {error && (
            <p role="alert" className="mt-3 flex items-center gap-2 text-label">
              <Icon name="alert" size={16} /> {error}
            </p>
          )}
        </div>
        <label className="flex min-h-11 cursor-pointer items-start gap-3">
          <input type="checkbox" checked={everywhere} onChange={(e) => setVoiceButton(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-primary" data-testid="voice-everywhere" />
          <span>
            <span className="block text-label font-medium">{copy.everywhere}</span>
            <span className="mt-0.5 block text-label text-fg-muted">{copy.everywhereNote}</span>
          </span>
        </label>
        <PillAction size="lg" onClick={onClose} disabled={recording} className="w-full" testId="voice-ready">
          {copy.ready}
        </PillAction>
      </div>
    </dialog>
  );
}
