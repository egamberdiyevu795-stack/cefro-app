import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ds";
import { ADMIN_COPY } from "@/content/copy/admin";
import { AdminFrame } from "@/features/admin/AdminFrame";
import { StudentsView } from "@/features/admin/StudentsView";
import { ADMIN_METADATA, adminOrNotFound } from "../guard";
import { describeChangeEnglish, dateTime } from "@/features/admin/students-view";
import { listLesson7Ai, listManagers, recentGrants, searchStudents } from "@/server/access/admin";

export const metadata: Metadata = { title: "Admin · Students", ...ADMIN_METADATA };

const copy = ADMIN_COPY.students;

/** Admin → Students: search, then a card per student with balances and one-click gifts. Owner and access managers. */
export default async function AdminStudentsPage() {
  const admin = await adminOrNotFound();
  const isOwner = admin.role === "owner";
  const [students, managers, lesson7, grants] = await Promise.all([
    searchStudents(""),
    isOwner ? listManagers() : Promise.resolve([]),
    isOwner ? listLesson7Ai() : Promise.resolve([]),
    recentGrants(),
  ]);
  return (
    <AdminFrame admin={admin} active="/admin/students" title={ADMIN_COPY.nav.students}>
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
