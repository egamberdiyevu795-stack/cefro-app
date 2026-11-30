import { Card, CardHeader, DeltaLabel, Icon, cx, styles } from "@/components/ds";
import { FEATURE_LABELS, LEVEL_LABELS, type PronunciationLevel } from "@/domain/evaluation/multilevel/levels";
import type { MultilevelResult } from "@/domain/evaluation/multilevel/result";
import type { SpeechMetrics } from "@/domain/speaking/metrics";
import { compareAttempts, type ComparisonVerdict, type FeatureComparison } from "@/domain/speaking/comparison";
import { Action, type ActionTarget } from "./sections";
import { formatDuration } from "./view-model";

/*
 * The retry comparison: attempt N-1 vs attempt N, on the design system. Every value comes from the two stored
 * evaluations (domain/speaking/comparison.ts): a one-band change is "slight" and never shown as progress on its own.
 * One black button: "Shu maqsad bilan qayta urinish" (the newer attempt's first retry focus).
 */

export interface ComparedAttempt {
  attemptNumber: number;
  result: MultilevelResult;
  metrics: SpeechMetrics | null;
  /** Evaluator and rubric version: a change is flagged, since bands may then not compare. */
  methodology: string;
  transcript: string;
}

const VERDICT: Record<ComparisonVerdict, { title: string; body: string }> = {
  clear_improvement: { title: "Javobingiz aniq yaxshiroq.", body: "Pastdagi o’zgarishlar haqiqiy rivoj deb hisoblashga yetarli." },
  slight_improvement: {
    title: "Biroz yaxshiroq, lekin farq kichik.",
    body: "O’xshash javoblar orasida ball bittaga o’zgarishi mumkin. Keyingi urinish bu saqlanadimi, ko’rsatadi.",
  },
  about_the_same: { title: "O’tgan safardagidek.", body: "Keyingi safar bitta aniq o’zgarish qilish uchun pastdagi maqsaddan foydalaning." },
  mixed: { title: "Ba’zi narsalar yaxshilandi, boshqalari yomonlashdi.", body: "Pastda nima o’zgarganini ko’ring va yaxshi chiqqanini saqlang." },
  slight_decline: { title: "Biroz pastroq, lekin odatiy farq doirasida.", body: "Bu hali haqiqiy orqaga ketish emas, lekin rivoj ham emas." },
  clear_decline: { title: "Bu urinish pastroq baholandi.", body: "Bunday bo’ladi. Pastdagi maqsadni ko’rib, yana bir bor urinib ko’ring." },
};

const OUTCOME: Record<"achieved" | "partly_achieved" | "not_achieved", { label: string; icon: "check" | "partly" | "cross" }> = {
  achieved: { label: "Maqsadga erishildi", icon: "check" },
  partly_achieved: { label: "Hali yo’q · qisman bor", icon: "partly" },
  not_achieved: { label: "Hali yo’q", icon: "cross" },
};

const level = (l: PronunciationLevel) => (l === "not_assessed" ? "Baholanmadi" : LEVEL_LABELS[l]);

export function ComparisonResult({
  before,
  after,
  taskTitle,
  onRetry,
  onBack,
  labels,
}: {
  /** Comparing with the entry test (from lesson 8): the names of the two answers. Default: “Attempt N”. */
  labels?: { before: string; after: string; heading: string };
  before: ComparedAttempt;
  after: ComparedAttempt;
  taskTitle: string;
  onRetry: ActionTarget;
  onBack: ActionTarget;
}) {
  const comparison = compareAttempts(
    { evaluation: before.result, metrics: before.metrics, methodology: before.methodology },
    { evaluation: after.result, metrics: after.metrics, methodology: after.methodology },
  );
  const verdict = VERDICT[comparison.verdict];
  const { band, questions } = comparison;
  const change = band.after - band.before;
  const review = after.result.assessment.retry_review;
  const next = comparison.practiceNext[0];
  const beforeName = labels?.before ?? `Attempt ${before.attemptNumber}`;
  const afterName = labels?.after ?? `Attempt ${after.attemptNumber}`;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,0.62fr)] lg:items-start">
      <div className="flex flex-col gap-4">
        <Card aria-labelledby="compare-title">
          <p className="text-caption text-fg-muted">{labels?.heading ?? "Qayta urinishingiz"} · {taskTitle}</p>
          <h1 id="compare-title" className="mt-1 text-title font-medium tracking-[-0.01em] text-fg">
            {beforeName} vs {afterName}
          </h1>
          <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <BandTile label={beforeName} band={band.before} name={band.beforeLabel} muted />
            <Icon name="chevronDown" size={20} className="-rotate-90 text-fg-subtle" />
            <BandTile label={afterName} band={band.after} name={band.afterLabel} />
          </div>
          {change > 0 && (
            <p className="mt-3">
              <DeltaLabel>
                +{change} {change === 1 ? "band" : "bands"}
              </DeltaLabel>
            </p>
          )}
          <p className="mt-4 text-body font-semibold text-fg">{verdict.title}</p>
          <p className="mt-1 text-body text-fg-muted">{verdict.body}</p>
          {comparison.methodologyChanged && (
            <p className="mt-3 rounded-tile bg-well p-3 text-label text-fg">
              <span className="font-semibold">Baholovchimizning turli versiyalarida baholangan.</span> Bu urinishlar orasida javoblarni
              baholash usulini o’zgartirdik, shuning uchun ballarni ehtiyotkorlik bilan solishtiring.
            </p>
          )}
        </Card>

        {review && review.objectives.length > 0 && (
          <Card aria-labelledby="goal-title">
            <CardHeader id="goal-title" title="Maqsadingiz" />
            <ul className="-my-1 divide-y divide-line">
              {review.objectives.map((o) => (
                <li key={o.objective} className="py-3">
                  <p className="flex items-center gap-1.5 text-label font-semibold text-fg">
                    <Icon name={OUTCOME[o.outcome].icon} size={14} className="text-fg-subtle" />
                    {OUTCOME[o.outcome].label}
                  </p>
                  <p className="mt-1 text-body text-fg">{o.objective}</p>
                  {o.evidence && <p className="mt-1 text-label text-fg-muted">{o.evidence}</p>}
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card aria-labelledby="next-title">
          <CardHeader id="next-title" title="Keyingi mashq" />
          {next ? (
            <div className="rounded-tile bg-well p-3">
              <p className="text-body text-fg">
                <span className="font-semibold">Maqsadingiz:</span> {next.objective}
              </p>
              {next.success_check && <p className="mt-1 text-label text-fg-muted">Natija berganini shundan bilasiz: {next.success_check}</p>}
            </div>
          ) : (
            <p className="text-body text-fg-muted">Bu safar yangi maqsad yo’q: natija saqlanishini tekshirish uchun qayta urining.</p>
          )}
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Action target={onRetry} icon="retry" className="w-full sm:w-auto">
              Shu maqsad bilan qayta urinish
            </Action>
            <Action target={onBack} variant="quiet" className="w-full sm:w-auto">
              {labels ? "Qayta test" : `${after.attemptNumber}-urinish`} natijasiga qaytish
            </Action>
          </div>
        </Card>
      </div>

      <div className="flex flex-col gap-4">
        <Card aria-labelledby="changes-title">
          <CardHeader id="changes-title" title="Nima o’zgardi" />
          <table className="w-full">
            <caption className="sr-only">Har bir ko’nikma darajasi, oldin va keyin</caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">Ko’nikma</th>
                <th scope="col">Oldin → keyin</th>
                <th scope="col">O’zgarish</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <tr>
                <th scope="row" className="py-2.5 text-left text-body font-semibold text-fg">
                  Hisoblangan savollar
                </th>
                <td className="py-2.5 text-right text-body text-fg tabular-nums">
                  {questions.before} → <span className="font-semibold">{questions.after}</span> / {questions.total}
                </td>
                <td className="py-2.5 pl-3 text-right">
                  <ChangeWord direction={questions.after > questions.before ? "improved" : questions.after < questions.before ? "declined" : "same"} />
                </td>
              </tr>
              {comparison.features.map((row) => (
                <tr key={row.feature}>
                  <th scope="row" className="py-2.5 text-left text-body font-semibold text-fg">
                    {FEATURE_LABELS[row.feature]}
                  </th>
                  <td className="py-2.5 text-right text-body text-fg">
                    {row.before === "not_assessed" && row.after === "not_assessed" ? (
                      <span className="text-fg-muted">Baholanmadi</span>
                    ) : (
                      <>
                        {level(row.before)} → <span className="font-semibold">{level(row.after)}</span>
                      </>
                    )}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <ChangeWord direction={row.direction} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {comparison.metrics && (
            <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4">
              <Metric label="Gapirish vaqti" before={formatDuration(comparison.metrics.speakingSeconds.before * 1000)} after={formatDuration(comparison.metrics.speakingSeconds.after * 1000)} />
              <Metric label="So’zlar" before={comparison.metrics.wordCount.before} after={comparison.metrics.wordCount.after} />
              <Metric label="Ikkilanishlar" before={comparison.metrics.fillerCount.before} after={comparison.metrics.fillerCount.after} />
            </dl>
          )}
        </Card>

        <Card>
          <details className="group">
            <summary className={cx("flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden", styles.FOCUS_RING)}>
              <span className="text-title font-medium tracking-[-0.01em] text-fg">Ikkala matn</span>
              <Icon name="chevronDown" size={16} className="text-fg-subtle transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-3 space-y-4">
              {[before, after].map((a) => (
                <div key={a === before ? "before" : "after"}>
                  <p className="text-caption font-semibold text-fg">{a === before ? beforeName : afterName}</p>
                  <p className="mt-1 whitespace-pre-line text-body text-fg">{a.transcript}</p>
                </div>
              ))}
            </div>
          </details>
        </Card>
      </div>
    </div>
  );
}

function BandTile({ label, band, name, muted = false }: { label: string; band: number; name: string; muted?: boolean }) {
  return (
    <div className="rounded-tile bg-well p-3">
      <p className="text-caption text-fg-muted">{label}</p>
      <p className={cx("text-stat font-light tracking-[-0.03em]", muted ? "text-fg-muted" : "text-fg")}>Ball {band}</p>
      <p className="text-label text-fg-muted">{name}</p>
    </div>
  );
}

/** The change in words (never colour alone); "Up a level" is the only lime label. */
function ChangeWord({ direction }: { direction: FeatureComparison["direction"] }) {
  if (direction === "improved") return <DeltaLabel>Yuqoriga</DeltaLabel>;
  const text = direction === "declined" ? "Pastga" : direction === "same" ? "Bir xil" : "—";
  return <span className="text-label text-fg-muted">{direction === "not_comparable" ? <span aria-label="Solishtirib bo’lmaydi">{text}</span> : text}</span>;
}

function Metric({ label, before, after }: { label: string; before: string | number; after: string | number }) {
  return (
    <div>
      <dt className="text-caption text-fg-muted">{label}</dt>
      <dd className="text-label text-fg tabular-nums">
        {before} → <span className="font-semibold">{after}</span>
      </dd>
    </div>
  );
}
