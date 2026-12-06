import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Card, CardHeader, Icon, StatRow } from "@/components/ds";
import { FEATURE_FLAGS } from "@/config/features";
import { describeChange } from "@/domain/access";
import { AdminSettings, AdminStudents } from "@/features/admin/AdminPanel";
import { AppShell } from "@/features/shell/AppShell";
import { accessLimitsOn, readAccessSettings } from "@/server/access/access-store";
import { findAdmin, listLesson7Ai, listManagers, recentGrants, searchStudents, spendStats, usageStats, type SpendStats, type UsageWindow } from "@/server/access/admin";
import { assertServerConfigured } from "@/server/config/boot-check";
import { ADMIN_COPY } from "@/content/copy/uz";
import { KillSwitch } from "@/features/admin/AdminCost";

export const metadata: Metadata = {
  title: "Admin panel",
  robots: { index: false, follow: false },
  // iOS turns emails and numbers into underlined links; on this page they are data, not links.
  formatDetection: { email: false, telephone: false, address: false },
};

/*
 * The admin panel (server/access/admin.ts): the owner (ADMIN_EMAILS or OWNER_EMAILS) and the access managers the owner
 * appointed. Built around the owner's main job, giving a student what they paid for (redesign of 30 Nov):
 *   1. "Bugun": limits on/off, today's AI spend against the limit, today's numbers. The kill switch (owner).
 *   2. "O’quvchilar": search by email, name or the user code from Telegram; open one, change, one "Saqlash".
 *   3. Folded, for occasional use: settings for everyone (owner), access managers (owner), spend details and the last
 *      7 days, the latest changes.
 * Anyone else gets the standard not-found page.
 */
export default async function AdminPage() {
  await connection();
  assertServerConfigured();
  const admin = await findAdmin();
  if (!admin) notFound();
  const isOwner = admin.role === "owner";
  const [settings, usage, students, managers, lesson7, grants, spend] = await Promise.all([
    readAccessSettings(),
    usageStats(),
    searchStudents(""),
    isOwner ? listManagers() : Promise.resolve([]),
    isOwner ? listLesson7Ai() : Promise.resolve([]),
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
      {isOwner && (
        <Link href="/admin/tekshiruv" data-testid="admin-tekshiruv-link" className="mb-4 inline-flex min-h-11 items-center text-body font-medium text-fg underline underline-offset-2">
          Tekshiruv
        </Link>
      )}
      <div className="mx-auto flex max-w-2xl flex-col gap-4 lg:mx-0">
        <Card aria-labelledby="today-title" data-testid="admin-status">
          <CardHeader id="today-title" title="Bugun" />
          <p className="mb-3 text-label text-fg-muted">
            {on ? "Cheklovlar yoqilgan: har kim bepul miqdorni va siz bergan sonni oladi." : "Cheklovlar o’chiq: hozir hech kim cheklanmaydi (Preview yoki ACCESS_LIMITS=off)."}
          </p>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {spend && <Tile label="AI xarajati" value={usd(spend.todayUsd)} hint={`chegara ${usd(spend.limitUsd)}`} />}
            <Tile label="Baholangan javoblar" value={String(usage.today.answers)} hint={`shundan mashq ${usage.today.practiceAnswers}`} />
            <Tile label="Boshlangan mocklar" value={String(usage.today.mocksStarted)} />
            <Tile label="Faol / yangi" value={`${usage.today.activeUsers} / ${usage.today.newAccounts}`} hint="foydalanuvchi / hisob" />
          </dl>
        </Card>
        {spend && <KillSwitch stored={spend.killSwitch.stored} env={spend.killSwitch.env} />}
        <AdminStudents initial={students} isOwner={isOwner} />
        {isOwner && (
          <Fold title="Hamma uchun sozlamalar" testId="admin-settings-fold">
            <AdminSettings initial={settings} />
          </Fold>
        )}
        {isOwner && lesson7.length > 0 && <AdminStudents initial={lesson7} isOwner title="AI baholi 7-dars yoqilganlar" searchable={false} testId="admin-lesson7" />}
        {isOwner && managers.length > 0 && <AdminStudents initial={managers} isOwner title="Ruxsat beruvchilar" searchable={false} testId="admin-managers" />}
        <Fold title="Xarajat va foydalanish (batafsil)" testId="admin-usage">
          {spend && <SpendDetails spend={spend} />}
          <div className="grid gap-4 sm:grid-cols-2">
            <Usage title="Bugun" window={usage.today} />
            <Usage title="Oxirgi 7 kun" window={usage.week} />
          </div>
          <p className="mt-3 text-caption text-fg-muted">Har bir baholangan javob AI’ga bitta pullik so’rov. Aniq xarajat AI provayderlari kabinetida.</p>
        </Fold>
        <Fold title="Oxirgi o’zgarishlar" testId="admin-grants">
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
        </Fold>
      </div>
    </AppShell>
  );
}

function SpendDetails({ spend }: { spend: SpendStats }) {
  return (
    <div className="mb-5" data-testid="admin-spend">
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
    </div>
  );
}

/** A folded section: closed by default, so the page opens on what the owner does most (the students). */
function Fold({ title, testId, children }: { title: string; testId: string; children: React.ReactNode }) {
  return (
    <Card data-testid={testId}>
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-title font-medium text-fg [&::-webkit-details-marker]:hidden">
          {title}
          <Icon name="chevronDown" size={16} className="shrink-0 text-fg-subtle transition-transform group-open:rotate-180" />
        </summary>
        <div className="mt-3">{children}</div>
      </details>
    </Card>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0 rounded-tile bg-well px-3 py-2">
      <dt className="text-caption text-fg-muted">{label}</dt>
      <dd className="text-title font-semibold tabular-nums text-fg">{value}</dd>
      {hint && <dd className="text-caption text-fg-muted">{hint}</dd>}
    </div>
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
