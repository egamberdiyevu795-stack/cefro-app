import type { Metadata } from "next";
import { Card, CardHeader, Icon, ProgressBar, StatRow } from "@/components/ds";
import { ADMIN_COPY } from "@/content/copy/admin";
import { AdminFrame } from "@/features/admin/AdminFrame";
import { KillSwitch } from "@/features/admin/KillSwitch";
import { ADMIN_METADATA, adminOrNotFound } from "./guard";
import { accessLimitsOn } from "@/server/access/access-store";
import { spendStats, usageStats, type SpendStats, type UsageWindow } from "@/server/access/admin";
import { overview } from "@/server/growth/overview";

export const metadata: Metadata = { title: "Admin · Overview", ...ADMIN_METADATA };

const copy = ADMIN_COPY.overview;

/*
 * Admin → Overview: new users (today / last 7 days / all time), active students today, full mocks started today, AI spend today
 * against the daily limit, and the invites. The owner also gets the pause switch and the spend details; an access manager sees
 * the numbers without the money.
 */
export default async function AdminOverviewPage() {
  const admin = await adminOrNotFound();
  const isOwner = admin.role === "owner";
  const [stats, spend, usage] = await Promise.all([overview(), isOwner ? spendStats() : Promise.resolve(null), isOwner ? usageStats() : Promise.resolve(null)]);
  const on = accessLimitsOn();

  return (
    <AdminFrame admin={admin} active="/admin" title={ADMIN_COPY.nav.overview}>
      <p className="text-label text-fg-muted">{on ? ADMIN_COPY.limitsOn : ADMIN_COPY.limitsOff}</p>

      <Card aria-labelledby="users-title" data-testid="overview-users">
        <CardHeader id="users-title" title={copy.usersTitle} />
        <dl className="grid grid-cols-3 gap-2">
          <Tile label={copy.today} value={stats.newUsers.today} testId="new-today" />
          <Tile label={copy.week} value={stats.newUsers.week} testId="new-week" />
          <Tile label={copy.allTime} value={stats.newUsers.allTime} testId="new-all" />
        </dl>
      </Card>

      <Card aria-labelledby="today-title" data-testid="overview-today">
        <CardHeader id="today-title" title={copy.activityTitle} />
        <dl className="grid grid-cols-2 gap-2">
          <Tile label={copy.activeToday} value={stats.activeToday} testId="active-today" />
          <Tile label={copy.mocksToday} value={stats.mocksToday} testId="mocks-today" />
        </dl>
      </Card>

      {isOwner && <SpendCard stats={stats.spend} />}

      <Card aria-labelledby="invites-title" data-testid="overview-invites">
        <CardHeader id="invites-title" title={copy.invitesTitle} />
        <dl>
          <StatRow label={copy.invitesJoined} value={String(stats.invites.signedUp)} />
          <StatRow label={copy.invitesScored} value={String(stats.invites.firstAnswers)} />
          <StatRow label={copy.invitesMocks} value={String(stats.invites.mocksGiven)} />
        </dl>
      </Card>

      {spend && <KillSwitch stored={spend.killSwitch.stored} env={spend.killSwitch.env} />}

      {spend && usage && (
        <Card data-testid="admin-usage">
          <details className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-title font-medium text-fg [&::-webkit-details-marker]:hidden">
              {copy.spendDetails}
              <Icon name="chevronDown" size={16} className="shrink-0 text-fg-subtle transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-3">
              <SpendDetails spend={spend} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Usage title={copy.today} window={usage.today} />
                <Usage title={copy.week} window={usage.week} />
              </div>
            </div>
          </details>
        </Card>
      )}
    </AdminFrame>
  );
}

function SpendCard({ stats }: { stats: { todayUsd: number; limitUsd: number; percent: number; killSwitch: boolean } }) {
  const reached = stats.todayUsd >= stats.limitUsd;
  return (
    <Card aria-labelledby="spend-title" data-testid="overview-spend">
      <CardHeader id="spend-title" title={copy.spendTitle} />
      <p className="text-title font-semibold tabular-nums text-fg" data-testid="spend-today">
        {copy.spendOf(usd(stats.todayUsd), usd(stats.limitUsd))}
      </p>
      <ProgressBar value={stats.percent / 100} label={copy.spendTitle} className="my-3" />
      <p className="text-label text-fg-muted">{reached ? copy.spendReached : copy.spendLeft(usd(Math.max(0, stats.limitUsd - stats.todayUsd)))}</p>
    </Card>
  );
}

function SpendDetails({ spend }: { spend: SpendStats }) {
  return (
    <div className="mb-5" data-testid="admin-spend">
      <dl>
        <StatRow label={copy.today} value={usd(spend.todayUsd)} />
        <StatRow label={copy.spendMonth} value={usd(spend.monthUsd)} />
        <StatRow label={copy.spendScorings} value={String(spend.scoringsToday)} />
      </dl>
      <p className="mb-2 mt-4 text-label font-semibold text-fg">{copy.topUsers}</p>
      {spend.topUsers.length === 0 ? (
        <p className="text-label text-fg-muted">{copy.topUsersEmpty}</p>
      ) : (
        <ol className="divide-y divide-line" data-testid="admin-top-users">
          {spend.topUsers.map((u) => (
            <li key={u.userId} className="flex items-baseline justify-between gap-3 py-2 text-label">
              <span className="min-w-0 break-all text-fg">
                {u.email ?? copy.deletedAccount}
                <span className="block font-mono text-caption text-fg-muted">
                  {u.userCode} · {copy.calls(u.calls)}
                </span>
              </span>
              <span className="shrink-0 font-semibold text-fg">{usd(u.costUsd)}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 text-caption text-fg-muted">{copy.spendNote}</p>
    </div>
  );
}

function Tile({ label, value, testId }: { label: string; value: number; testId: string }) {
  return (
    <div className="min-w-0 rounded-tile bg-well px-3 py-2">
      <dt className="text-caption text-fg-muted">{label}</dt>
      <dd className="text-title font-semibold tabular-nums text-fg" data-testid={testId}>
        {value}
      </dd>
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
        <StatRow label="Scored answers" value={String(window.answers)} />
        <StatRow label="Of them single-part tests" value={String(window.practiceAnswers)} />
        <StatRow label="Full mocks started" value={String(window.mocksStarted)} />
        <StatRow label="Students who answered" value={String(window.activeUsers)} />
        <StatRow label="New accounts" value={String(window.newAccounts)} />
      </dl>
    </div>
  );
}
