"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Card, CardHeader, cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { ADMIN_COPY } from "@/content/copy/admin";
import type { Left, PerPart } from "@/domain/access";
import { EXAM_PART_IDS, type ExamPartId } from "@/domain/speaking/exam-part";
import { FIELD, FIELD_LABEL, QUIET_BUTTON, errorMessage } from "@/features/account/fields";
import { balanceSentence, leftText, partTestSentence, shortDate, whoText } from "./students-view";

const copy = ADMIN_COPY.students;
const GIVE_BUTTON = cx(styles.PILL_QUIET, "bg-primary text-on-primary hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60");

export interface AdminStudent {
  id: string;
  name: string | null;
  email: string;
  role: "student" | "teacher";
  joinedAt: string;
  accessManager: boolean;
  lesson7Ai: boolean;
  owner: boolean;
  userCode: string;
  telegram?: string | null;
  summary: { mocksLeft: Left; mocksStarted: number; retriesLeft: Left; retriesUsed: number; practicePerDay: Left; practiceLeft: Left; partTestsLeft: PerPart<number> };
}

/**
 * The Students page: search, then one card per student with their balances and one-click "Give 1 full mock" / "Give 1 retry".
 * A click changes the balance at once (one logged change) and the card says in a sentence what happened and what the student has
 * now. Taking one back, the manager switch and AI-scored lesson 7 are under "More options" (the last two: owner only).
 */
export function StudentsView({ initial, isOwner, title = ADMIN_COPY.nav.students, searchable = true, testId = "admin-students" }: { initial: AdminStudent[]; isOwner: boolean; title?: string; searchable?: boolean; testId?: string }) {
  const id = useId();
  const ready = useHydrated();
  const [query, setQuery] = useState("");
  const [shownQuery, setShownQuery] = useState("");
  const [rows, setRows] = useState(initial);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search(q: string) {
    setSearching(true);
    setError(null);
    try {
      const response = await fetch(`/api/admin/users?q=${encodeURIComponent(q)}`, { credentials: "same-origin" });
      if (!response.ok) return setError(await errorMessage(response, copy.network));
      setRows(((await response.json()) as { results: AdminStudent[] }).results);
      setShownQuery(q.trim());
    } catch {
      setError(copy.network);
    } finally {
      setSearching(false);
    }
  }

  return (
    <Card aria-labelledby={`${id}-title`} data-testid={testId}>
      <CardHeader id={`${id}-title`} title={title} />
      {searchable && (
        <form
          className="mb-4 grid gap-1"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            void search(query);
          }}
        >
          <label htmlFor={`${id}-q`} className={FIELD_LABEL}>
            {copy.searchLabel}
          </label>
          <div className="flex flex-wrap gap-2">
            <input
              id={`${id}-q`}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={!ready}
              placeholder={copy.searchPlaceholder}
              className={cx(FIELD, "min-w-0 flex-1")}
              data-testid="admin-search"
            />
            <button type="submit" disabled={!ready || searching} className={QUIET_BUTTON} data-testid="admin-search-button">
              {searching ? copy.searching : copy.searchButton}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p role="alert" className="mb-3 text-label text-danger">
          {error}
        </p>
      )}
      {searchable && !shownQuery && rows.length > 0 && <p className="mb-2 text-label text-fg-muted">{copy.newest}</p>}
      {rows.length === 0 ? (
        <p className="text-label text-fg-muted" data-testid="admin-no-students">
          {copy.none}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <li key={row.id}>
              <StudentCard
                row={row}
                isOwner={isOwner}
                onChange={(next) => setRows((current) => current.map((r) => (r.id === next.id ? next : r)))}
              />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function StudentCard({ row, isOwner, onChange }: { row: AdminStudent; isOwner: boolean; onChange: (next: AdminStudent) => void }) {
  const ready = useHydrated();
  const [busy, setBusy] = useState(false);
  const [sentence, setSentence] = useState<{ ok: boolean; text: string } | null>(null);
  const live = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (sentence) live.current?.focus?.();
  }, [sentence]);

  /** One change: the server applies it, logs it and returns the student as they are now. */
  async function change(body: Record<string, unknown>, say: (next: AdminStudent) => string) {
    if (busy) return;
    setBusy(true);
    setSentence(null);
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(row.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(body),
      });
      if (!response.ok) return setSentence({ ok: false, text: await errorMessage(response, copy.network) });
      const next = ((await response.json()) as { user: AdminStudent }).user;
      onChange(next);
      setSentence({ ok: true, text: say(next) });
    } catch {
      setSentence({ ok: false, text: copy.network });
    } finally {
      setBusy(false);
    }
  }

  const s = row.summary;
  const who = { name: row.name, email: row.email };
  const give = (kind: "mock" | "retry", delta: 1 | -1) =>
    change(kind === "mock" ? { addMocks: delta } : { addRetries: delta }, (next) => balanceSentence(kind, delta, who, kind === "mock" ? next.summary.mocksLeft : next.summary.retriesLeft));
  const givePartTest = (part: ExamPartId, delta: 1 | -1) =>
    change({ addPartTests: { part, n: delta } }, (next) => partTestSentence(part, delta, who, next.summary.partTestsLeft[part]));
  const disabled = !ready || busy;

  return (
    <article className="rounded-tile bg-well p-4" data-testid="student-card" data-email={row.email} aria-label={whoText(who)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="min-w-0 break-all text-body font-semibold text-fg">{row.name ?? row.email}</h3>
        <p className="text-caption text-fg-muted">{copy.joined(shortDate(row.joinedAt))}</p>
      </div>
      {row.name && <p className="break-all text-label text-fg-muted">{row.email}</p>}
      {row.telegram && <p className="break-all text-label text-fg-muted" data-testid="student-telegram">{row.telegram}</p>}
      <p className="mt-1 text-caption text-fg-muted">
        {copy.code(row.userCode)}
        {row.role === "teacher" && ` · ${copy.teacherTag}`}
        {row.owner && ` · ${copy.ownerTag}`}
        {row.accessManager && !row.owner && ` · ${copy.managerTag}`}
        {row.lesson7Ai && ` · ${copy.lesson7Tag}`}
      </p>

      <dl className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Balance label={copy.mocksLeft} value={leftText(s.mocksLeft)} hint={copy.mocksStarted(s.mocksStarted)} testId="balance-mocks" />
        <Balance label={copy.retriesLeft} value={leftText(s.retriesLeft)} hint={copy.retriesUsed(s.retriesUsed)} testId="balance-retries" />
        <Balance label={copy.testsLeft} value={leftText(s.practiceLeft)} hint={copy.testsOf(leftText(s.practicePerDay))} testId="balance-tests" />
      </dl>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={disabled} onClick={() => void give("mock", 1)} className={GIVE_BUTTON} data-testid="give-mock">
          {busy ? copy.working : copy.giveMock}
        </button>
        <button type="button" disabled={disabled} onClick={() => void give("retry", 1)} className={QUIET_BUTTON} data-testid="give-retry">
          {busy ? copy.working : copy.giveRetry}
        </button>
      </div>

      <section className="mt-3 rounded-tile bg-card px-3 py-2" aria-label={copy.partTestsTitle} data-testid="part-tests">
        <h4 className="text-caption text-fg-muted">{copy.partTestsTitle}</h4>
        <ul className="mt-1 divide-y divide-line">
          {EXAM_PART_IDS.map((part) => (
            <li key={part} className="flex min-h-11 items-center justify-between gap-2" data-testid={`part-tests-${part}`}>
              <span className="text-label text-fg">
                {copy.partLabel(part)} · <span className="font-semibold tabular-nums" data-testid={`part-tests-left-${part}`}>{s.partTestsLeft[part]}</span> {copy.partTestsLeftWord}
              </span>
              <span className="flex gap-1">
                <button
                  type="button"
                  disabled={disabled || s.partTestsLeft[part] === 0}
                  onClick={() => void givePartTest(part, -1)}
                  className={QUIET_BUTTON}
                  aria-label={copy.takePartTest(part)}
                  data-testid={`take-part-test-${part}`}
                >
                  −1
                </button>
                <button type="button" disabled={disabled} onClick={() => void givePartTest(part, 1)} className={QUIET_BUTTON} aria-label={copy.givePartTest(part)} data-testid={`give-part-test-${part}`}>
                  +1
                </button>
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-1 text-caption text-fg-muted">{copy.partTestsHint}</p>
      </section>

      {sentence && (
        <p
          ref={live}
          tabIndex={-1}
          role={sentence.ok ? "status" : "alert"}
          className={cx("mt-3 text-label outline-none", sentence.ok ? "text-fg" : "text-danger")}
          data-testid="student-confirmation"
        >
          {sentence.text}
        </p>
      )}

      <details className="mt-3">
        <summary className="inline-flex min-h-9 cursor-pointer items-center text-label text-fg-muted hover:text-fg">{copy.moreOptions}</summary>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={disabled} onClick={() => void give("mock", -1)} className={QUIET_BUTTON} data-testid="take-mock">
            {copy.takeMock}
          </button>
          <button type="button" disabled={disabled} onClick={() => void give("retry", -1)} className={QUIET_BUTTON} data-testid="take-retry">
            {copy.takeRetry}
          </button>
          {isOwner && (
            <>
              <button
                type="button"
                disabled={disabled}
                onClick={() => void change({ accessManager: !row.accessManager }, (next) => (next.accessManager ? copy.madeManager(whoText(who)) : copy.removedManager(whoText(who))))}
                className={QUIET_BUTTON}
                data-testid="toggle-manager"
              >
                {row.accessManager ? copy.removeManager : copy.makeManager}
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => void change({ lesson7Ai: !row.lesson7Ai }, (next) => copy.lesson7Switched(whoText(who), next.lesson7Ai))}
                className={QUIET_BUTTON}
                data-testid="toggle-lesson7"
              >
                {row.lesson7Ai ? copy.lesson7Off : copy.lesson7On}
              </button>
            </>
          )}
        </div>
      </details>
    </article>
  );
}

function Balance({ label, value, hint, testId }: { label: string; value: string; hint: string; testId: string }) {
  return (
    <div className="min-w-0 rounded-tile bg-card px-3 py-2">
      <dt className="text-caption text-fg-muted">{label}</dt>
      <dd className="text-title font-semibold tabular-nums text-fg" data-testid={testId}>
        {value}
      </dd>
      <dd className="text-caption text-fg-muted">{hint}</dd>
    </div>
  );
}
