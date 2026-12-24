"use client";

import { useState } from "react";
import { Card, PillAction, cx, styles } from "@/components/ds";
import { QUICK_WIN_UI } from "@/features/explain/quick-win-copy";
import type { CapKind } from "@/features/explain/types";
import { CAP_KINDS, isConfirmed, progressOf, type ReviewLabel, type ReviewLabelInput } from "./model";
import { REVIEW_COPY } from "./copy";
import type { ReviewPart } from "./types";

export interface LessonOption {
  step: string;
  title: string;
}

/** The list of the Tekshiruv page: progress, the export button, then every part as a card (oldest student first). */
export function ReviewList({ parts, lessons, demo = false }: { parts: readonly ReviewPart[]; lessons: readonly LessonOption[]; demo?: boolean }) {
  const [labels, setLabels] = useState<Record<string, ReviewLabel | null>>(() => Object.fromEntries(parts.map((p) => [p.attemptId, p.label])));
  const progress = progressOf(parts.map((p) => ({ reviewable: p.reviewable, label: labels[p.attemptId] ?? null, hasQuickWins: (p.explanation?.quickWins.length ?? 0) > 0 })));
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4" data-testid="review-list">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lead font-medium text-fg" data-testid="review-progress">
          {REVIEW_COPY.progress(progress.done, progress.total)}
        </p>
        <a
          href={demo ? "#" : "/api/admin/review/export"}
          download={!demo}
          aria-disabled={demo}
          data-testid="review-export"
          className={cx("inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-body font-medium text-on-primary hover:bg-primary-hover", styles.FOCUS_RING)}
        >
          {REVIEW_COPY.export}
        </a>
      </div>
      <p className="text-label text-fg-muted">{REVIEW_COPY.intro}</p>
      {parts.length === 0 && <p className="text-body text-fg-muted">{REVIEW_COPY.empty}</p>}
      {parts.map((part) => (
        <ReviewCard key={part.attemptId} part={part} lessons={lessons} demo={demo} label={labels[part.attemptId] ?? null} onSaved={(label) => setLabels((all) => ({ ...all, [part.attemptId]: label }))} />
      ))}
    </div>
  );
}

function ReviewCard({ part, lessons, label, onSaved, demo }: { demo: boolean; part: ReviewPart; lessons: readonly LessonOption[]; label: ReviewLabel | null; onSaved: (label: ReviewLabel) => void }) {
  const [draft, setDraft] = useState<ReviewLabelInput>(() => ({ bandOk: label?.bandOk ?? null, wrongCap: label?.wrongCap ?? null, note: label?.note ?? null, lessonOk: label?.lessonOk ?? null, lessonStep: label?.lessonStep ?? null, quickWinOk: label?.quickWinOk ?? null, wrongQuickWins: label?.wrongQuickWins ?? [] }));
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");
  const hasQuickWins = (part.explanation?.quickWins.length ?? 0) > 0;
  const confirmed = isConfirmed(draft, hasQuickWins);

  async function save() {
    setStatus("saving");
    if (demo) {
      // Mock mode sends nothing: the label stays on this page only.
      onSaved({ ...draft, at: new Date().toISOString() });
      setStatus("saved");
      return;
    }
    try {
      const response = await fetch("/api/admin/review/label", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ attemptId: part.attemptId, label: draft }) });
      if (!response.ok) throw new Error(String(response.status));
      const { at } = (await response.json()) as { at: string };
      onSaved({ ...draft, at });
      setStatus("saved");
    } catch {
      setStatus("failed");
    }
  }

  const change = (patch: Partial<ReviewLabelInput>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setStatus("idle");
  };
  const { analysis, explanation } = part;
  return (
    <Card aria-label={`${part.student} · ${part.part}`} data-testid="review-part" data-part={part.part} data-confirmed={confirmed && label !== null ? "true" : "false"}>
      <p className="text-caption font-semibold text-fg-muted" data-testid="review-id">
        {part.student} · {REVIEW_COPY.mock(part.mockNo)} · Part {part.part} · {REVIEW_COPY.attempt(part.attemptNo)}
      </p>
      <p className="mt-1 text-body font-semibold text-fg">
        {part.band ? `Ball ${part.band.band}/${part.band.bandMax} · ${part.band.label}` : REVIEW_COPY.notScored}
        {part.band && <span className="ml-2 font-normal text-fg-muted">(→ {part.band.targetBand})</span>}
      </p>
      {part.taskTitle && <p className="text-label text-fg-muted">{part.taskTitle}</p>}

      {analysis && (
        <div className="mt-3" data-testid="review-caps">
          <p className="text-caption font-semibold text-fg-muted">{REVIEW_COPY.caps}</p>
          <ul className="mt-1 flex flex-wrap gap-2">
            {analysis.caps.map((cap) => {
              const holds = analysis.binding.some((b) => b.kind === cap.kind);
              return (
                <li key={cap.kind} data-cap={cap.kind} data-holds={holds} className={cx("rounded-full px-3 py-1 text-label", holds ? "bg-primary text-on-primary" : "bg-well text-fg")}>
                  {cap.kind} {cap.cap}
                  {holds && <span className="sr-only"> {REVIEW_COPY.holds}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <details className="mt-3">
        <summary className={cx("min-h-11 cursor-pointer py-2 text-label font-medium text-fg", styles.FOCUS_RING)}>{REVIEW_COPY.transcript}</summary>
        <p className="whitespace-pre-wrap text-body text-fg" data-testid="review-transcript">
          {part.transcript || "—"}
        </p>
      </details>

      <div className="mt-3 border-t border-line pt-3" data-testid="review-app">
        <p className="text-caption font-semibold text-fg-muted">{REVIEW_COPY.appShows}</p>
        {explanation && explanation.reasons.length > 0 ? (
          <ol className="mt-2 grid gap-3">
            {explanation.reasons.map((r) => (
              <li key={r.kind} data-reason={r.kind} className="grid gap-1">
                <p className="text-body font-semibold text-fg">
                  {r.kind}
                  {r.rule ? ` · ${r.rule}` : ""}
                </p>
                {r.quote && <blockquote className="border-l-2 border-line pl-3 text-label text-fg">{r.quote.text}</blockquote>}
                <p className="text-label text-fg">{r.fix}</p>
                <p className="text-label text-fg-muted" data-testid="review-reason-lesson">
                  → {r.shortcut ? `${r.shortcut.title} (Mashq qilish)` : r.lesson.title} · {r.lesson.step}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-1 text-label text-fg-muted">{REVIEW_COPY.noReason}</p>
        )}
        {explanation?.ladder && (
          <p className="mt-2 text-label text-fg" data-testid="review-ladder">
            {explanation.ladder.text}
          </p>
        )}
        {explanation && explanation.quickWins.length > 0 && (
          <div className="mt-3" data-testid="review-quick-wins">
            <p className="text-caption font-semibold text-fg-muted">{QUICK_WIN_UI.quickWinsTitle}</p>
            <ul className="mt-1 grid gap-2">
              {explanation.quickWins.map((q) => (
                <li key={`${q.id}-${q.question ?? 0}`} data-quick-win={q.id} className="grid gap-1">
                  <p className="text-body font-semibold text-fg">
                    {q.id} · {q.source} · +{q.gain}
                  </p>
                  <p className="text-label text-fg">{q.text}</p>
                  {q.quote && <blockquote className="border-l-2 border-line pl-3 text-label text-fg">{q.quote}</blockquote>}
                </li>
              ))}
            </ul>
          </div>
        )}
        {explanation && explanation.lessons.length > 1 && (
          <p className="mt-2 text-label text-fg-muted" data-testid="review-lessons">
            {explanation.lessons.map((l) => `${l.title} · ${l.step} (${l.kind})`).join(" / ")}
          </p>
        )}
        {part.lesson && (
          <p className="mt-2 text-body font-medium text-fg" data-testid="review-lesson">
            {REVIEW_COPY.recommended}: {part.lesson.title} · {part.lesson.step}
          </p>
        )}
      </div>

      {part.flags.length > 0 && (
        <p className="mt-3 rounded-tile bg-well p-3 text-label text-fg" data-testid="review-flags">
          {REVIEW_COPY.flags}: {part.flags.map((f) => f.kind || "?").join(", ")}
        </p>
      )}

      {part.reviewable && (
        <div className="mt-4 grid gap-4 border-t border-line pt-4" data-testid="review-questions">
          <Question text={REVIEW_COPY.bandQuestion} testId="band" value={draft.bandOk} onChange={(bandOk) => change({ bandOk, wrongCap: bandOk ? null : draft.wrongCap })}>
            {draft.bandOk === false && (
              <div className="grid gap-2">
                <p className="text-caption font-semibold text-fg-muted">{REVIEW_COPY.whichCap}</p>
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={REVIEW_COPY.whichCap}>
                  {CAP_KINDS.map((cap: CapKind) => (
                    <Chip key={cap} on={draft.wrongCap === cap} testId={`cap-${cap}`} onClick={() => change({ wrongCap: cap })}>
                      {cap}
                    </Chip>
                  ))}
                </div>
                <label className="grid gap-1 text-caption font-semibold text-fg-muted">
                  {REVIEW_COPY.note}
                  <textarea
                    data-testid="review-note"
                    rows={2}
                    maxLength={400}
                    value={draft.note ?? ""}
                    onChange={(e) => change({ note: e.target.value })}
                    className={cx("w-full rounded-tile border border-line bg-card p-2 text-body font-normal text-fg", styles.FOCUS_RING)}
                  />
                </label>
              </div>
            )}
          </Question>
          <Question text={REVIEW_COPY.lessonQuestion} testId="lesson" value={draft.lessonOk} onChange={(lessonOk) => change({ lessonOk, lessonStep: lessonOk ? null : draft.lessonStep })}>
            {draft.lessonOk === false && (
              <label className="grid gap-1 text-caption font-semibold text-fg-muted">
                {REVIEW_COPY.pickLesson}
                <select
                  data-testid="review-lesson-select"
                  value={draft.lessonStep ?? ""}
                  onChange={(e) => change({ lessonStep: e.target.value || null })}
                  className={cx("h-11 w-full rounded-tile border border-line bg-card px-2 text-body font-normal text-fg", styles.FOCUS_RING)}
                >
                  <option value="">—</option>
                  {lessons.map((l) => (
                    <option key={l.step} value={l.step}>
                      {l.title} · {l.step}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </Question>
          {hasQuickWins && (
            <Question text={QUICK_WIN_UI.reviewQuestion} testId="quickwin" value={draft.quickWinOk} onChange={(quickWinOk) => change({ quickWinOk, wrongQuickWins: quickWinOk ? [] : draft.wrongQuickWins })}>
              {draft.quickWinOk === false && (
                <div className="flex flex-wrap gap-2" role="group" aria-label={QUICK_WIN_UI.quickWinsTitle}>
                  {(explanation?.quickWins ?? []).map((q) => (
                    <Chip
                      key={`${q.id}-${q.question ?? 0}`}
                      on={draft.wrongQuickWins.includes(q.id)}
                      multi
                      testId={`wrong-${q.id}`}
                      onClick={() => change({ wrongQuickWins: draft.wrongQuickWins.includes(q.id) ? draft.wrongQuickWins.filter((id) => id !== q.id) : [...draft.wrongQuickWins, q.id] })}
                    >
                      {q.id}
                    </Chip>
                  ))}
                </div>
              )}
            </Question>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <PillAction onClick={() => void save()} variant="quiet" disabled={status === "saving"} className="w-full sm:w-auto">
              {REVIEW_COPY.save}
            </PillAction>
            <span className="text-label text-fg-muted" role="status" data-testid="review-status">
              {status === "saved" ? REVIEW_COPY.saved : status === "failed" ? REVIEW_COPY.saveFailed : ""}
            </span>
          </div>
        </div>
      )}
    </Card>
  );
}

function Question({ text, testId, value, onChange, children }: { text: string; testId: string; value: boolean | null; onChange: (value: boolean) => void; children?: React.ReactNode }) {
  return (
    <fieldset className="grid gap-2" data-testid={`question-${testId}`}>
      <legend className="text-body font-semibold text-fg">{text}</legend>
      <div className="flex gap-2" role="radiogroup" aria-label={text}>
        <Chip on={value === true} testId={`${testId}-yes`} onClick={() => onChange(true)}>
          {REVIEW_COPY.yes}
        </Chip>
        <Chip on={value === false} testId={`${testId}-no`} onClick={() => onChange(false)}>
          {REVIEW_COPY.no}
        </Chip>
      </div>
      {children}
    </fieldset>
  );
}

function Chip({ on, testId, onClick, children, multi = false }: { on: boolean; testId: string; onClick: () => void; children: React.ReactNode; multi?: boolean }) {
  return (
    <button
      type="button"
      role={multi ? "checkbox" : "radio"}
      aria-checked={on}
      data-testid={testId}
      onClick={onClick}
      className={cx("min-h-11 min-w-16 rounded-full px-4 text-body font-medium", on ? "bg-primary text-on-primary" : "bg-well text-fg hover:bg-line", styles.FOCUS_RING)}
    >
      {children}
    </button>
  );
}
