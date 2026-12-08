import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ds";
import { ADMIN_COPY } from "@/content/copy/admin";
import { FEEDBACK_KINDS, isLessonRatingKind, summariseLessonRatings, summariseRatings } from "@/domain/growth/feedback";
import { lessonTitle } from "@/features/explain/lesson-rule";
import { AdminFrame } from "@/features/admin/AdminFrame";
import { ADMIN_METADATA, adminOrNotFound } from "../guard";
import { dateTime } from "@/features/admin/students-view";
import { listFeedback } from "@/server/growth/feedback";

export const metadata: Metadata = { title: "Admin · Feedback", ...ADMIN_METADATA };

const copy = ADMIN_COPY.feedback;

/** Admin → Feedback: ratings (0 to 10) and comments, after the Part 2 lessons and after a full mock. Owner only. */
export default async function AdminFeedbackPage() {
  const admin = await adminOrNotFound(true);
  const all = await listFeedback(2000);
  const lessons = summariseLessonRatings(all);
  const lines = all.filter((l) => !isLessonRatingKind(l.kind)).slice(0, 200);
  return (
    <AdminFrame admin={admin} active="/admin/feedback" title={ADMIN_COPY.nav.feedback}>
      <p className="text-label text-fg-muted">{copy.intro}</p>
      {FEEDBACK_KINDS.map((kind) => {
        const sum = summariseRatings(lines.filter((l) => l.kind === kind).map((l) => l.rating));
        return (
          <Card key={kind} aria-labelledby={`${kind}-title`} data-testid={`feedback-${kind}`}>
            <CardHeader id={`${kind}-title`} title={copy.kinds[kind]} />
            {sum.count === 0 ? (
              <p className="text-label text-fg-muted">{copy.none}</p>
            ) : (
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <Tile label={copy.average} value={String(sum.average)} />
                <Tile label={copy.answers} value={String(sum.count)} />
                <Tile label={copy.high} value={String(sum.high)} />
                <Tile label={copy.low} value={String(sum.low)} />
              </dl>
            )}
          </Card>
        );
      })}
      <Card aria-labelledby="lessons-title" data-testid="feedback-lessons">
        <CardHeader id="lessons-title" title={copy.lessonsTitle} />
        {lessons.length === 0 ? (
          <p className="text-label text-fg-muted">{copy.lessonsNone}</p>
        ) : (
          <ul className="divide-y divide-line">
            {lessons.map((l) => (
              <li key={l.step} className="flex items-baseline justify-between gap-3 py-2 text-label" data-testid="feedback-lesson">
                <span className="min-w-0 text-fg">
                  {l.step.replace(/^part-(\d)-(\d)-.*/, "Part $1.$2").replace(/^part-(\d)-lesson.*/, "Part $1")} · {lessonTitle(l.step)}
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-fg">{copy.lessonStars(l.average, l.count)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card aria-labelledby="latest-title" data-testid="feedback-list">
        <CardHeader id="latest-title" title={copy.listTitle} />
        {lines.length === 0 ? (
          <p className="text-label text-fg-muted">{copy.none}</p>
        ) : (
          <ul className="divide-y divide-line">
            {lines.map((l) => (
              <li key={l.id} className="py-3" data-testid="feedback-line">
                <p className="flex flex-wrap items-baseline gap-x-2 text-label">
                  <span className="rounded-full bg-well px-2.5 py-0.5 font-semibold tabular-nums text-fg">{l.rating}/10</span>
                  <span className="text-fg">{copy.kinds[l.kind as keyof typeof copy.kinds] ?? l.kind}</span>
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-body text-fg">{l.comment ?? <span className="text-fg-muted">{copy.noComment}</span>}</p>
                <p className="mt-1 break-all text-caption text-fg-muted">
                  {l.email ?? copy.deletedAccount} · {dateTime(l.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AdminFrame>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-tile bg-well px-3 py-2">
      <dt className="text-caption text-fg-muted">{label}</dt>
      <dd className="text-title font-semibold tabular-nums text-fg">{value}</dd>
    </div>
  );
}
