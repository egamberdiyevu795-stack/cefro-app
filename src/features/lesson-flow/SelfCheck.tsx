"use client";

import { Card, Icon, PillAction, cx } from "@/components/ds";
import { SELF_CHECK_COPY } from "@/content/lesson-flow/placeholder-copy";
import { useMicBlocked } from "@/features/part2/speech";
import { SELF_CHECK_MIC_BLOCKED } from "./LessonHelp";

/**
 * The self-check card, one for every part (P1.1-U14). It shows when the speech check could not run, so the student marks
 * what they did: a first line says why (U-15), "Yozuvimni tinglash" sits above the items so they can listen to
 * themselves, each item is a short question with an example, and the button confirms the student's own marks (it does
 * not "check" anything).
 */
export interface SelfCheckItem {
  id: string;
  /** The question (existing lesson copy). */
  label: React.ReactNode;
  checked: boolean;
  onChange: (value: boolean) => void;
  testId: string;
  /** Key into SELF_CHECK_COPY.example; no example line when unknown. */
  example?: string;
}

/** The card's first line (why it shows) and "Yozuvimni tinglash" above the items. */
export function SelfCheckIntro({ playback, playbackTestId = "selfcheck-playback" }: { playback?: string | null; playbackTestId?: string }) {
  const blocked = useMicBlocked();
  return (
    <>
      <p className={cx("text-label", blocked ? "text-fg" : "text-fg-muted")} data-testid="selfcheck-why" data-reason={blocked ? "mic-blocked" : "check-failed"}>
        {blocked ? SELF_CHECK_MIC_BLOCKED : SELF_CHECK_COPY.why}
      </p>
      {playback && (
        <div>
          <p className="mb-1 text-label font-semibold">{SELF_CHECK_COPY.listen}</p>
          <audio controls src={playback} className="w-full" data-testid={playbackTestId} />
        </div>
      )}
    </>
  );
}

/** The button that confirms the student's own marks (it does not "check" anything). */
export function SelfCheckConfirm({ onClick, testId, className }: { onClick: () => void; testId: string; className?: string }) {
  return (
    <PillAction size="lg" className={cx("mt-1 w-full", className)} onClick={onClick} testId={testId}>
      {SELF_CHECK_COPY.confirm}
    </PillAction>
  );
}

export function SelfCheckCard({
  items,
  onConfirm,
  playback,
  testId = "selfcheck",
  confirmTestId,
  playbackTestId = "selfcheck-playback",
  children,
  className,
}: {
  items: SelfCheckItem[];
  onConfirm: () => void;
  /** The student's recording (an object URL), if there is one. */
  playback?: string | null;
  testId?: string;
  confirmTestId: string;
  playbackTestId?: string;
  /** Extra controls under the items (e.g. word chips). */
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cx("space-y-2 !p-4", className)} data-testid={testId}>
      <SelfCheckIntro playback={playback} playbackTestId={playbackTestId} />
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.id}>
            <label className="flex min-h-11 items-start gap-3 py-1 text-body">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-[var(--color-accent)]"
                checked={item.checked}
                onChange={(e) => item.onChange(e.target.checked)}
                data-testid={item.testId}
              />
              <span className="min-w-0">
                {item.label}
                {item.example && SELF_CHECK_COPY.example[item.example] && <span className="mt-0.5 block text-label text-fg-muted">{SELF_CHECK_COPY.example[item.example]}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {children}
      <SelfCheckConfirm onClick={onConfirm} testId={confirmTestId} />
    </Card>
  );
}

/**
 * A result mark (P1.1-U10, Rule 4): ✓ for done, a grey "not heard" dash for the rest. Never orange, never red, never a
 * checkbox; the words are what the sr-only text says.
 */
export function ResultMark({ ok, size = 16, className }: { ok: boolean; size?: number; className?: string }) {
  return ok ? (
    <Icon name="check" size={size} className={cx("shrink-0", className)} />
  ) : (
    <span aria-hidden="true" className={cx("inline-flex shrink-0 items-center justify-center text-fg-subtle", className)} style={{ width: size, height: size }}>
      <span className="block h-0.5 w-2.5 rounded-full bg-current" />
    </span>
  );
}
