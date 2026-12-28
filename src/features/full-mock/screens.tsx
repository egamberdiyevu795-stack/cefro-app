import { CREDITS_COPY } from "@/content/copy/uz";
import { Card, Icon, PillAction, PillButton, PageTitle, cx } from "@/components/ds";
import { leftLabel, type Left } from "@/domain/access";
import { MOCK_PARTS, mockProgressLabel } from "@/domain/speaking/full-mock";
import { examPartLabel, type ExamPartId } from "@/domain/speaking/exam-part";
import { PART_NAMES } from "@/features/dashboard/progress";
import { MicCheck } from "@/features/speaking-practice/components/MicCheck";
import type { UploadState } from "./upload-queue";

/*
 * The full mock's own screens on the design system (docs/design-system.md, "To’liq mock imtihon"). The parts themselves are the
 * single-part screens, unchanged. One black button per screen: "Mockni boshlash" / "Mockni davom ettirish" (start), none while a part
 * runs (the part's own), "Qayta yuborish" (a part that did not reach the server). The finished mock is the mock result page (features/mock-result).
 */

/** The thin line above a running part: "Part 2 of 4", with four segments. Not interactive. */
export function MockProgressLine({ part }: { part: ExamPartId }) {
  const position = MOCK_PARTS.indexOf(part);
  return (
    <div className="flex items-center gap-3" data-testid="mock-progress">
      <p className="shrink-0 text-label font-medium text-fg" aria-live="polite">
        {mockProgressLabel(part)}
      </p>
      <div className="flex min-w-0 flex-1 gap-1" aria-hidden="true">
        {MOCK_PARTS.map((p, i) => (
          <span key={p} className={cx("h-1 flex-1 rounded-full", i <= position ? "bg-accent" : "bg-well")} />
        ))}
      </div>
    </div>
  );
}

/**
 * "Before you start" (a new mock) or "Mockingizni davom ettiring" (some parts are already saved). The black button is the tap that
 * unlocks sound for the whole mock; with a consent `lock` it is replaced by the lock's own explanation.
 */
export function MockStartCard({
  done,
  lock,
  starting,
  error,
  ready,
  onStart,
  greeting,
  freeOnce = false,
}: {
  /** This is the student's one free mock. */
  freeOnce?: boolean;
  /** Exam laptop: "Hi Aziza, this mock is saved to your account". Replaces the heading; nothing else changes. */
  greeting?: string;
  /** Parts already saved (continuing); empty for a new mock. */
  done: readonly ExamPartId[];
  /** Shown instead of the start button: why this caller may not record. */
  lock?: React.ReactNode;
  starting: boolean;
  error: string | null;
  /** False until the page's scripts have run: the buttons wait for it. */
  ready: boolean;
  onStart: () => void;
}) {
  const resuming = done.length > 0;
  const next = MOCK_PARTS.find((p) => !done.includes(p));
  return (
    <Card aria-labelledby="mock-start-title" className="lg:grid lg:grid-cols-2 lg:gap-x-10" data-testid="mock-start">
      {/* Desktop: the words and the button on the left, the four parts on the right. Phones: one column in reading order. */}
      <div>
      <p className="text-caption text-fg-muted">Speaking · 4 qism</p>
      <PageTitle id="mock-start-title" className="mt-1">
        {greeting ?? (resuming ? "Mockingizni davom ettiring" : "To’liq mock imtihon")}
      </PageTitle>
      <p className="mt-3 text-body text-fg">
        {resuming
          ? `Tugatgan qismlaringiz saqlandi. Mock ${next ? examPartLabel(next) : "oxirgi qism"} bilan davom etadi.`
          : "Haqiqiy imtihondagidek taxminan 15 daqiqa. Tinch joy toping va iloji bo’lsa, mikrofonli quloqchin taqing."}
      </p>
      <p className="mt-2 text-body text-fg">
        {greeting ? "Imtihondagidek, qismlar orasida to’xtab bo’lmaydi. Natijalaringiz telefoningizda bo’ladi." : "Imtihondagidek, qismlar orasida to’xtab bo’lmaydi. Natijalarni tugagach ko’rasiz."}
      </p>

      </div>
      <ol className="mt-5 divide-y divide-line lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0" data-testid="mock-parts">
        {MOCK_PARTS.map((part) => {
          const isDone = done.includes(part);
          return (
            <li key={part} className="flex min-h-11 items-center gap-3 py-2" data-state={isDone ? "done" : "todo"}>
              <span
                aria-hidden="true"
                className={cx("flex size-6 shrink-0 items-center justify-center rounded-full text-label font-semibold", isDone ? "bg-primary text-on-primary" : "bg-well text-fg")}
              >
                {isDone ? <Icon name="check" size={14} /> : MOCK_PARTS.indexOf(part) + 1}
              </span>
              <span className="min-w-0 flex-1 text-body text-fg">
                <span className="font-semibold">{examPartLabel(part)}</span> · {PART_NAMES[part]}
              </span>
              <span className="shrink-0 text-label text-fg-muted">{isDone ? "Saqlandi" : part === next ? "Keyingisi" : ""}</span>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 border-t border-line pt-5">
        {lock ?? (
          <>
            {freeOnce && !resuming && (
              <p className="mb-5 rounded-tile bg-well px-4 py-3 text-body font-medium text-fg" data-testid="free-mock-once">
                <span aria-hidden="true">🎁 </span>
                {CREDITS_COPY.freeMockOnce}
              </p>
            )}
            {error && (
              <p role="alert" className="mb-4 text-body text-fg" data-testid="mock-start-error">
                {error}
              </p>
            )}
            <div className="mb-5">
              <MicCheck ready={ready} />
            </div>
            <PillAction onClick={onStart} size="lg" icon="mic" disabled={!ready || starting} className="w-full sm:w-auto disabled:cursor-wait">
              {starting ? "Boshlanmoqda…" : resuming ? "Mockni davom ettirish" : "Mockni boshlash"}
            </PillAction>
          </>
        )}
      </div>
    </Card>
  );
}

const UPLOAD_TEXT: Record<UploadState["kind"] | "none", string> = {
  sending: "Yuborilmoqda…",
  sent: "Yuborildi",
  failed: "Yuborilmadi",
  none: "Kutilmoqda",
};

/**
 * After the last part, while any part has not reached the server yet: one row per part with its state. The black button
 * appears only for a part that failed and can still be sent; a part that can never be sent says why and offers the way out.
 */
export function MockSendingCard({
  parts,
  states,
  finishFailed = null,
  onRetry,
}: {
  parts: readonly ExamPartId[];
  states: Partial<Record<ExamPartId, UploadState>>;
  /** Every part was sent but the mock could not be closed (a connection problem): said here, with "Qayta yuborish". */
  finishFailed?: string | null;
  onRetry: () => void;
}) {
  const failed = parts.map((p) => states[p]).filter((s): s is Extract<UploadState, { kind: "failed" }> => s?.kind === "failed");
  const canRetry = failed.some((s) => !s.final) || Boolean(finishFailed);
  const finalFailure = failed.find((s) => s.final);
  return (
    <Card aria-labelledby="mock-sending-title" className="w-full max-w-2xl" data-testid="mock-sending">
      <p className="flex items-center gap-2 text-label font-semibold text-fg" aria-live="polite">
        <Icon name="scoring" size={16} className="text-fg-subtle" />
        {failed.length > 0 || finishFailed ? "Hammasi yuborilmadi" : "Javoblaringiz yuborilmoqda"}
      </p>
      <PageTitle id="mock-sending-title" className="mt-3">
        {failed.length > 0 ? "Ba’zi qismlar hali yuborilmadi" : finishFailed ? "Oxirgi qadam" : "Deyarli tayyor"}
      </PageTitle>
      <p className="mt-3 text-body text-fg">
        {failed.length > 0
          ? (finalFailure?.message ?? "Yozuvlaringiz saqlanib turibdi. Internetni tekshirib, qayta yuboring.")
          : (finishFailed ?? "Barcha qismlar yuborilguncha bu sahifani yopmang. Har bir qism kelishi bilan baholanadi.")}
      </p>
      <ul className="mt-5 divide-y divide-line">
        {parts.map((part) => {
          const state = states[part];
          return (
            <li key={part} className="flex min-h-11 items-center gap-3 py-2" data-part={part} data-state={state?.kind ?? "none"}>
              <span className="min-w-0 flex-1 text-body text-fg">
                <span className="font-semibold">{examPartLabel(part)}</span> · {PART_NAMES[part]}
              </span>
              <span className="shrink-0 text-label font-medium text-fg">{UPLOAD_TEXT[state?.kind ?? "none"]}</span>
            </li>
          );
        })}
      </ul>
      {canRetry && (
        <div className="mt-5">
          <PillAction onClick={onRetry} size="lg" icon="retry" className="w-full sm:w-auto">
            Qayta yuborish
          </PillAction>
        </div>
      )}
      {failed.length > 0 && !canRetry && (
        <div className="mt-5">
          <PillButton href="/practice" size="lg" className="w-full sm:w-auto">
            Mashq sahifasiga qaytish
          </PillButton>
        </div>
      )}
    </Card>
  );
}

export type MockCardState =
  /** `left`: how many mocks this account has left (shown when access limits are on). */
  | { kind: "start"; href: string; left?: Left; /** The one mock left is the free gift (domain/access.ts, isOnlyFreeMock). */ free?: true }
  /** Access (domain/access.ts): no mock left, or a visitor without an account. Asks for access instead of a Start button. */
  | { kind: "locked"; lock: "no_mocks" | "mock_needs_account" }
  | { kind: "continue"; href: string; done: readonly ExamPartId[] }
  /** Mock mode: the demo, always playable. `soon` adds the "Tez kunda" note when the real mock is not open yet. */
  | { kind: "demo"; href: string; soon: boolean }
  | { kind: "soon" };

/**
 * The "To’liq mock imtihon" card at the top of `/practice`, and its one black button: Start (real, all four parts live),
 * Continue (a mock is in progress), Try the demo (mock mode), or no button at all, just "Tez kunda.", until the real mock
 * is open. The dashboard's Continue card says the same thing in its own layout.
 */
export function MockExamCard({ state }: { state: MockCardState }) {
  const next = state.kind === "continue" ? MOCK_PARTS.find((p) => !state.done.includes(p)) : undefined;
  return (
    <Card aria-labelledby="mock-card-title" data-testid="mock-card" data-state={state.kind}>
      {/* An action card (one title, one line, one button) has no line under its title, here and on Home. */}
      <h2 id="mock-card-title" className="text-title font-medium tracking-[-0.01em] text-fg">
        {state.kind === "continue" ? "Mockingizni davom ettiring" : "To’liq mock imtihon"}
      </h2>
      <p className="mt-1 text-label text-fg-muted">
        {state.kind === "continue" && next
          ? `Saqlandi: ${state.done.map(examPartLabel).join(", ") || "hech narsa"}. Keyingisi: ${examPartLabel(next)}.`
          : "Barcha 4 qism, taxminan 15 daqiqa, haqiqiy imtihondagidek."}
      </p>
      {state.kind === "soon" && (
        <p className="mt-2 text-label text-fg-muted" data-testid="mock-status">
          <span className="font-medium text-fg">Tez kunda.</span> To’liq mock hali ochilmagan.
        </p>
      )}
      {state.kind === "demo" && state.soon && (
        <p className="mt-2 text-label text-fg-muted" data-testid="mock-status">
          <span className="font-medium text-fg">Tez kunda.</span> Namunani sinab ko’rishingiz mumkin, u baholanmaydi.
        </p>
      )}
      {state.kind === "start" && state.free && (
        <p className="mt-3 text-label font-medium text-fg" data-testid="free-mock-once">
          <span aria-hidden="true">🎁 </span>
          {CREDITS_COPY.freeMockOnce}
        </p>
      )}
      {state.kind === "start" && !state.free && state.left !== undefined && (
        <p className="mt-2 text-label text-fg-muted" data-testid="mocks-left">
          Qolgan mocklar: <span className="font-medium text-fg">{leftLabel(state.left)}</span>
        </p>
      )}
      {state.kind === "locked" && (
        <div data-testid="mock-locked">
          <p className="mt-2 text-label text-fg-muted">
            {state.lock === "no_mocks"
              ? CREDITS_COPY.mockPaid
              : CREDITS_COPY.mockNeedsAccount}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            {state.lock === "no_mocks" ? (
              <PillButton href="/pricing?sabab=mock" size="lg" className="w-full sm:w-auto">
                {CREDITS_COPY.mockBuy}
              </PillButton>
            ) : (
              <PillButton href="/register?next=%2Fpractice" size="lg" className="w-full sm:w-auto">
                Hisob ochish
              </PillButton>
            )}
          </div>
        </div>
      )}
      {state.kind !== "soon" && state.kind !== "locked" && (
        <div className="mt-4">
          <PillButton href={state.href} size="lg" icon="mic" className="w-full sm:w-auto">
            {state.kind === "continue" ? "Mockingizni davom ettiring" : state.kind === "demo" ? "Namuna mockni sinab ko’ring" : "Mock imtihonni boshlash"}
          </PillButton>
        </div>
      )}
    </Card>
  );
}

/** The dashboard card of a mock in progress: it replaces the page's other black button (Practise next goes grey). */
export function ContinueMockCard({ href, done, quiet = false, className }: { href: string; done: readonly ExamPartId[]; /** A teacher's Home keeps "Sinf ochish" as its black button. */ quiet?: boolean; className?: string }) {
  const next = MOCK_PARTS.find((p) => !done.includes(p));
  return (
    <Card aria-labelledby="continue-mock-title" className={cx("flex items-center justify-between gap-4", className)} data-testid="continue-mock">
      <div className="min-w-0">
        <p className="text-caption text-fg-muted">To’liq mock imtihon</p>
        <h2 id="continue-mock-title" className="mt-0.5 text-title font-medium tracking-[-0.01em] text-fg">
          Mockingizni davom ettiring
        </h2>
        <p className="mt-0.5 text-label text-fg-muted">{next ? `${MOCK_PARTS.length} qismdan ${done.length} tasi saqlandi · keyingisi: ${examPartLabel(next)}` : "Barcha qismlar saqlandi"}</p>
      </div>
      <PillButton href={href} variant={quiet ? "quiet" : "primary"} size="lg" className="shrink-0">
        Davom etish
      </PillButton>
    </Card>
  );
}
