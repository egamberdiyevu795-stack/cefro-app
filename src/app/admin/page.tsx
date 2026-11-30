import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Card, CardHeader, StatRow } from "@/components/ds";
import { FEATURE_FLAGS } from "@/config/features";
import { describeChange } from "@/domain/access";
import { AdminSettings, AdminStudents } from "@/features/admin/AdminPanel";
import { AppShell } from "@/features/shell/AppShell";
import { accessLimitsOn, readAccessSettings } from "@/server/access/access-store";
import { findAdmin, listManagers, recentGrants, searchStudents, spendStats, usageStats, type SpendStats, type UsageWindow } from "@/server/access/admin";
import { assertServerConfigured } from "@/server/config/boot-check";
import { ADMIN_COPY } from "@/content/copy/uz";
import { AddMocksByCode, KillSwitch } from "@/features/admin/AdminCost";

export const metadata: Metadata = { title: "Admin panel", robots: { index: false, follow: false } };

/*
 * The admin panel (server/access/admin.ts): the owner (ADMIN_EMAILS or OWNER_EMAILS) and the access managers the owner
 * appointed. Top to bottom: whether the limits are on; for ADMIN_EMAILS only, AI spend (today, this month, scorings today,
 * the 10 dearest users), the kill switch and "Mock qo’shish" by user code; usage today and this week, the free amounts (owner), the student list with search and
 * "Ruxsat berish", the access managers (owner), the latest changes. Anyone else gets the standard not-found page.
 */
export default async function AdminPage() {
  await connection();
  assertServerConfigured();
  const admin = await findAdmin();
  if (!admin) notFound();
  const isOwner = admin.role === "owner";
  const [settings, usage, students, managers, grants, spend] = await Promise.all([
    readAccessSettings(),
    usageStats(),
    searchStudents(""),
    isOwner ? listManagers() : Promise.resolve([]),
    recentGrants(),
    isOwner ? spendStats() : Promise.resolve(null),
  ]);
  const on = accessLimitsOn();

  return (
    <AppShell flags={FEATURE_FLAGS} account="real" back={false} activeHref="/profile">
      <h1 className="mb-1 text-title font-medium tracking-[-0.01em] text-fg">Admin panel</h1>
      <p className="mb-4 text-label text-fg-muted">
        {admin.email} · {isOwner ? "Egasi" : "Ruxsat beruvchi"}
      </p>
      <div className="mx-auto flex max-w-2xl flex-col gap-4 lg:mx-0">
        <Card data-testid="admin-status">
          <p className="text-body text-fg">
            {on ? (
              <>
                Cheklovlar <span className="font-semibold">yoqilgan</span>: har kim bepul miqdorni va siz bergan ruxsatni oladi.
              </>
            ) : (
              <>
                Cheklovlar <span className="font-semibold">o’chiq</span>: hozir hech kim cheklanmaydi (bu Preview yoki ACCESS_LIMITS=off).
              </>
            )}
          </p>
        </Card>
        {spend && <SpendCard spend={spend} />}
        {spend && <KillSwitch stored={spend.killSwitch.stored} env={spend.killSwitch.env} />}
        {spend && <AddMocksByCode />}
        <Card aria-labelledby="usage-title" data-testid="admin-usage">
          <CardHeader id="usage-title" title="Foydalanish" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Usage title="Bugun" window={usage.today} />
            <Usage title="Oxirgi 7 kun" window={usage.week} />
          </div>
          <p className="mt-3 text-caption text-fg-muted">Har bir baholangan javob AI’ga bitta pullik so’rov. Aniq xarajat AI provayderlari kabinetida.</p>
        </Card>
        {isOwner && <AdminSettings initial={settings} />}
        <AdminStudents initial={students} isOwner={isOwner} />
        {isOwner && <AdminStudents initial={managers} isOwner title="Ruxsat beruvchilar" searchable={false} testId="admin-managers" />}
        <Card aria-labelledby="grants-title" data-testid="admin-grants">
          <CardHeader id="grants-title" title="Oxirgi o’zgarishlar" />
          {grants.length === 0 ? (
            <p className="text-label text-fg-muted">Hali o’zgarish yo’q.</p>
          ) : (
            <ul className="divide-y divide-line">
              {grants.map((g) => (
                <li key={g.id} className="py-2 text-label">
                  <span className="text-fg">{describeChange(g.change)}</span>
                  <span className="block break-all text-fg-muted">
                    {g.to} · {g.by} · {formatTime(g.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </AppShell>
  );
}

function SpendCard({ spend }: { spend: SpendStats }) {
  return (
    <Card aria-labelledby="spend-title" data-testid="admin-spend">
      <CardHeader id="spend-title" title={ADMIN_COPY.spendTitle} />
      <dl>
        <StatRow label={ADMIN_COPY.today} value={usd(spend.todayUsd)} />
        <StatRow label={ADMIN_COPY.month} value={usd(spend.monthUsd)} />
        <StatRow label={ADMIN_COPY.scoringsToday} value={String(spend.scoringsToday)} />
      </dl>
      <p className="mt-2 text-caption text-fg-muted">{ADMIN_COPY.limit(usd(spend.limitUsd))}</p>
      <p className="mb-2 mt-4 text-label font-semibold text-fg">{ADMIN_COPY.topUsersTitle}</p>
      {spend.topUsers.length === 0 ? (
        <p className="text-label text-fg-muted">{ADMIN_COPY.topUsersEmpty}</p>
      ) : (
        <ol className="divide-y divide-line" data-testid="admin-top-users">
          {spend.topUsers.map((u) => (
            <li key={u.userId} className="flex items-baseline justify-between gap-3 py-2 text-label">
              <span className="min-w-0 break-all text-fg">
                {u.email ?? ADMIN_COPY.deletedAccount}
                <span className="block font-mono text-caption text-fg-muted">
                  {u.userCode} · {ADMIN_COPY.calls(u.calls)}
                </span>
              </span>
              <span className="shrink-0 font-semibold text-fg">{usd(u.costUsd)}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 text-caption text-fg-muted">{ADMIN_COPY.spendNote}</p>
    </Card>
  );
}

function usd(value: number): string {
  return `$${value.toFixed(2)}`;
}

function Usage({ title, window }: { title: string; window: UsageWindow }) {
  return (
    <div>
      <p className="mb-1 text-label font-semibold text-fg">{title}</p>
      <dl>
        <StatRow label="Baholangan javoblar" value={String(window.answers)} />
        <StatRow label="Shundan mashq" value={String(window.practiceAnswers)} />
        <StatRow label="Boshlangan mocklar" value={String(window.mocksStarted)} />
        <StatRow label="Faol foydalanuvchilar" value={String(window.activeUsers)} />
        <StatRow label="Yangi hisoblar" value={String(window.newAccounts)} />
      </dl>
    </div>
  );
}

function formatTime(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 5 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${String(d.getUTCFullYear()).slice(2)} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
