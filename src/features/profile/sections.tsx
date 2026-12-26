import Link from "next/link";
import { Card, CardHeader, PillButton, ProgressBar, cx, styles } from "@/components/ds";
import { mockLink } from "@/features/demo/demo-mode";
import { ACCOUNT_COPY } from "@/content/copy/account";
import type { DeleteProof } from "@/domain/account";
import { DeleteAccount } from "@/features/settings/DeleteAccount";
import { SignOut } from "@/features/settings/SignOut";
import { consentLines, type ConsentRecord } from "@/domain/consent";
import type { AccountInfo } from "@/server/account/account-store";
import { ProfileName } from "./ProfileName";
import { attemptCountText, memberSinceText, type ProfileLevel } from "./view-model";

/**
 * (a) Who this is and where they stand: name (editable), how they sign in (email, or Telegram), level, exam date, lessons
 * finished, member since and practice attempts. A visitor without an account gets "Hisobsiz mashq qilyapsiz" with the two
 * ways in right there: opening an account is the one thing this page wants from them, so it is their one black button.
 */
export function AccountCard({
  account,
  attempts,
  level,
  lessons,
  exam,
  mock,
  showLevel = true,
}: {
  account: AccountInfo;
  attempts: number;
  level: ProfileLevel;
  lessons: { done: number; total: number };
  /** The exam date's own editor. */
  exam: React.ReactNode;
  mock: boolean;
  /** False for a teacher: their Account is their account, not a student's level and practice count. */
  showLevel?: boolean;
}) {
  return (
    <Card aria-label="Hisobingiz">
      <div className="flex flex-col gap-4">
        {account.kind === "registered" ? (
          <div className="flex flex-col gap-3">
            <ProfileName name={account.name} demo={mock} />
            {account.email && (
              <div>
                <p className="text-caption text-fg-muted">Email</p>
                <p className="mt-0.5 break-all text-body text-fg" data-testid="profile-email">
                  {account.email}
                </p>
              </div>
            )}
            {account.telegram && (
              <div>
                <p className="text-caption text-fg-muted">{ACCOUNT_COPY.telegram}</p>
                <p className="mt-0.5 break-all text-body text-fg" data-testid="profile-telegram">
                  {account.telegram.username ? `@${account.telegram.username}` : ACCOUNT_COPY.telegramLinked}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div>
            <p className="text-title font-medium tracking-[-0.01em] text-fg">Hisobsiz mashq qilyapsiz</p>
            <p className="mt-1 text-body text-fg-muted">Javoblaringiz shu brauzerda saqlanadi. Istalgan qurilmada saqlash uchun hisob oching.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <PillButton href="/register?next=/profile" size="lg">Hisob ochish</PillButton>
              <PillButton href="/login?next=/profile" variant="quiet">
                Kirish
              </PillButton>
            </div>
          </div>
        )}
        {showLevel && (
          <div className="border-t border-line pt-4">
            <LevelBlock level={level} mock={mock} />
          </div>
        )}
        <section aria-label="Imtihon sanangiz" className="border-t border-line pt-4">
          {exam}
        </section>
        {showLevel && (
          <div className="border-t border-line pt-4" data-testid="profile-lessons">
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-caption text-fg-muted">{ACCOUNT_COPY.lessonsDone}</p>
              <p className="text-label font-semibold tabular-nums text-fg">
                {lessons.done}/{lessons.total}
              </p>
            </div>
            <ProgressBar value={lessons.done / lessons.total} label={ACCOUNT_COPY.lessonsDone} className="mt-2" />
          </div>
        )}
        <dl className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line pt-4 text-label text-fg-muted">
          {account.kind === "registered" && (
            <div>
              <dt className="sr-only">A’zo bo’lgan sana</dt>
              <dd data-testid="profile-member-since">{memberSinceText(account.memberSince)}</dd>
            </div>
          )}
          {showLevel && (
            <div>
              <dt className="sr-only">Mashq urinishlari</dt>
              <dd data-testid="profile-attempts">{attemptCountText(attempts)}</dd>
            </div>
          )}
        </dl>
      </div>
    </Card>
  );
}

/**
 * The current level: the same level, target and basis as Home (`currentLevel`). Information, not a call to action:
 * Account is where the student changes their name, password or exam date, so it holds no practice button (the black
 * one belongs on Home). With no level yet, a quiet text link to Home, never a button.
 */
function LevelBlock({ level, mock }: { level: ProfileLevel; mock: boolean }) {
  return level.kind === "level" ? (
    <div>
      <p className="text-caption text-fg-muted">Hozirgi daraja</p>
      <p className="flex items-baseline gap-2">
        <span className="text-stat font-semibold tracking-[-0.02em] text-fg" data-testid="profile-level">
          {level.level}
        </span>
        <span className="text-lead font-medium text-fg">· maqsad {level.target}</span>
      </p>
      <p className="mt-1 text-caption text-fg-muted">{level.basis}</p>
    </div>
  ) : (
    <div>
      <p className="text-caption text-fg-muted">Hozirgi daraja</p>
      <p className="mt-0.5 text-title font-medium tracking-[-0.01em] text-fg" data-testid="profile-level">
        Hali daraja yo’q
      </p>
      <p className="mt-0.5 text-body text-fg-muted">
        Part 2 topshirig’iga javob bering, darajangiz shu yerda chiqadi.{" "}
        <Link href={mockLink("/dashboard", mock)} className={cx("font-medium text-fg underline underline-offset-2", styles.FOCUS_RING)}>
          Darajangizni Bosh sahifada aniqlang
        </Link>
      </p>
    </div>
  );
}

/**
 * Recording consent (pilot, docs/consent-design.md section 2b): shown only while consent is required. Read-only: only
 * the owner can record consent (scripts/set-consent.mjs), so there is no button here. Withdrawing for good is Delete my
 * account, below.
 */
export function ConsentCard({ record }: { record: ConsentRecord }) {
  const lines = consentLines(record);
  return (
    <Card aria-labelledby="account-consent">
      <CardHeader title="Yozib olishga rozilik" id="account-consent" />
      <div className="flex flex-col gap-2" data-testid="consent-status" data-status={record.status ?? "waiting"}>
        <p className="text-body font-semibold text-fg">{lines.title}</p>
        <p className="text-body text-fg">{lines.body}</p>
        <p className="border-t border-line pt-3 text-label text-fg-muted">{lines.retention}</p>
      </div>
    </Card>
  );
}

/** (c) What is changed rarely, one line each; a tap opens one. */
export function SettingsCard({ children }: { children: React.ReactNode }) {
  return (
    <Card aria-labelledby="account-settings" className="pb-2! sm:pb-3!">
      <CardHeader title={ACCOUNT_COPY.settingsTitle} id="account-settings" className="mb-0!" />
      {children}
    </Card>
  );
}

/** (d) Sign out, then Delete my account, last and small. Accounts only. */
export function LeaveCard({ mock, items, proof, bot, openDelete }: { mock: boolean; items: readonly string[]; proof: DeleteProof; bot: string | null; openDelete: boolean }) {
  return (
    <Card aria-label="Chiqish">
      <SignOut demo={mock} />
      <div className="mt-4 border-t border-line pt-3">
        <DeleteAccount demo={mock} items={items} proof={proof} bot={bot} defaultOpen={openDelete} />
      </div>
    </Card>
  );
}
