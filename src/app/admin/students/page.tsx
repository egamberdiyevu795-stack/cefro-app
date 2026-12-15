import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ds";
import { ADMIN_COPY } from "@/content/copy/admin";
import { AdminFrame } from "@/features/admin/AdminFrame";
import { StudentsView } from "@/features/admin/StudentsView";
import { ADMIN_METADATA, adminOrNotFound } from "../guard";
import { describeChangeEnglish, dateTime } from "@/features/admin/students-view";
import { listLesson7Ai, listManagers, recentGrants, searchStudents } from "@/server/access/admin";
import { stoppedAfterIntroList } from "@/server/growth/overview";
import { groupByJoinDay, telegramLink } from "@/domain/growth/stalled";

export const metadata: Metadata = { title: "Admin · Students", ...ADMIN_METADATA };

const copy = ADMIN_COPY.students;

/** Admin → Students: search, then a card per student with balances and one-click gifts. Owner and access managers. */
export default async function AdminStudentsPage() {
  const admin = await adminOrNotFound();
  const isOwner = admin.role === "owner";
  const [students, managers, lesson7, grants, stalled] = await Promise.all([
    searchStudents(""),
    isOwner ? listManagers() : Promise.resolve([]),
    isOwner ? listLesson7Ai() : Promise.resolve([]),
    recentGrants(),
    isOwner ? stoppedAfterIntroList() : Promise.resolve([]),
  ]);
  return (
    <AdminFrame admin={admin} active="/admin/students" title={ADMIN_COPY.nav.students}>
      {isOwner && (
        <Card aria-labelledby="stalled-title" data-testid="admin-stalled">
          <CardHeader id="stalled-title" title={`${copy.stalledTitle} · ${stalled.length}`} />
          <p className="mb-2 text-label text-fg-muted">{copy.stalledHint}</p>
          {stalled.length === 0 ? (
            <p className="text-label text-fg-muted">{copy.stalledEmpty}</p>
          ) : (
            // Owner, 15 Dec: one group per day the students joined (Tashkent), newest open, so today's new students are apart.
            <div className="space-y-2">
              {groupByJoinDay(stalled.slice(0, 200)).map((group, index) => (
                <details key={group.day} open={index === 0} className="rounded-lg border border-line" data-testid="stalled-day" data-day={group.day}>
                  <summary className="flex cursor-pointer items-center justify-between px-3 py-2 text-label font-semibold text-fg">
                    <span>{copy.stalledJoined(group.day)}</span>
                    <span className="text-fg-muted">{copy.stalledCount(group.students.length)}</span>
                  </summary>
                  <ul className="divide-y divide-line px-3">
                    {group.students.map((s) => {
                      const link = telegramLink(s);
                      return (
                        <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-label">
                          <span className="min-w-0">
                            <span className="block truncate text-fg">{s.name || s.email || s.id.slice(0, 8)}</span>
                            <span className="block truncate text-fg-muted">
                              {copy.stalledIntroAt} {dateTime(s.introDoneAt)}
                              {s.examDate ? ` · ${copy.stalledExam} ${s.examDate}` : ""}
                              {!link && s.email ? ` · ${s.email}` : ""}
                            </span>
                          </span>
                          {link ? (
                            <a href={link} target="_blank" rel="noreferrer" className="shrink-0 font-medium text-fg underline">
                              {s.telegramUsername ? `@${s.telegramUsername}` : "Telegram"}
                            </a>
                          ) : (
                            <span className="shrink-0 text-fg-muted">{copy.stalledNoTelegram}</span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </details>
              ))}
            </div>
          )}
        </Card>
      )}
      <StudentsView initial={students} isOwner={isOwner} />
      {isOwner && managers.length > 0 && <StudentsView initial={managers} isOwner title={copy.managersTitle} searchable={false} testId="admin-managers" />}
      {isOwner && lesson7.length > 0 && <StudentsView initial={lesson7} isOwner title={copy.lesson7Title} searchable={false} testId="admin-lesson7" />}
      <Card aria-labelledby="grants-title" data-testid="admin-grants">
        <CardHeader id="grants-title" title={copy.recentTitle} />
        {grants.length === 0 ? (
          <p className="text-label text-fg-muted">{copy.recentEmpty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {grants.map((g) => (
              <li key={g.id} className="py-2 text-label">
                <span className="text-fg">{describeChangeEnglish(g.change)}</span>
                <span className="block break-all text-fg-muted">
                  {g.to} · {g.by === "system:invite" ? copy.recentAutomatic : g.by} · {dateTime(g.at)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </AdminFrame>
  );
}
