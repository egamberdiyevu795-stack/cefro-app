import type { Metadata } from "next";
import Link from "next/link";
import { cx } from "@/components/ds/cx";
import * as styles from "@/components/ds/styles";
import { Card, DemoLabel } from "@/components/ds";
import { AuthForm } from "@/features/account/AuthForm";
import { TelegramLoginButton } from "@/features/account/TelegramLoginButton";
import { telegramBotName } from "@/server/auth/telegram-plugin";
import { safeNextPath } from "@/features/account/safe-next";
import { WELCOME_PATH } from "@/features/entry/welcome";
import { isMockQuery } from "@/features/demo/demo-mode";
import { REGISTER, entryHref } from "@/features/entry/content";
import { emailAvailable } from "@/server/email/email";
import { mockLink } from "@/features/demo/demo-mode";
import { EntryFrame, EntryHeading, EntrySwitch } from "@/features/entry/EntryFrame";

export const metadata: Metadata = { title: "Hisob ochish" };

/**
 * Create account ("Natijalaringizni saqlang"). Owner, 13 Dec: Telegram only (was: Telegram first, 12 Dec). While Telegram login is on, the big blue
 * "Telegram orqali kirish" is the one main action and the email form waits behind a small link (REGISTER.emailLink), so a
 * new student signs up the way reminders and results can reach them. With Telegram login off (or in mock mode) the email
 * form shows straight away. Email form: email and password ("Kamida 8 ta belgi."), the black "Hisob ochish". No
 * name here: it is set later on the Account page (the account starts with none). What the browser practised before
 * signing up is kept (the anonymous identity is merged into the account by the server).
 */
export default async function Page(props: PageProps<"/register">) {
  const query = await props.searchParams;
  // A new account goes to the welcome screen, which leads into the first lesson, "Speakingga tanishtiruv" (owner, 11 and
  // 12 Dec), unless the page that sent the student here asked to come back (`?next=`, e.g. the part picked in the intro).
  const next = query.next === undefined ? WELCOME_PATH : safeNextPath(query.next);
  const mock = isMockQuery(query);
  const bot = mock ? null : telegramBotName();
  return (
    <EntryFrame mock={mock} back={{ href: mockLink("/", mock), label: "Orqaga" }}>
      {mock && <DemoLabel variant="entry" className="w-fit bg-card" />}
      <section className="space-y-3">
        <EntryHeading>{REGISTER.heading}</EntryHeading>
        <p className="text-lead text-fg-muted">{REGISTER.line}</p>
      </section>
      <Card>
        {bot ? (
          // Owner, 13 Dec: new accounts only through Telegram (students here do not use email). Email sign-in stays on /login
          // for the accounts made before; those link Telegram before their next lesson (server/access/telegram-gate.ts).
          <div className="space-y-5">
            <TelegramLoginButton bot={bot} next={next} />
            <ol className="space-y-2" data-testid="register-steps">
              {REGISTER.steps.map((step, i) => (
                <li key={step} className="flex items-center gap-3 text-body text-fg">
                  <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-well text-caption font-semibold">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
            <p className="text-label text-fg-muted">{REGISTER.reassure}</p>
          </div>
        ) : (
          <AuthForm mode="register" next={next} mock={mock} forgotHref={mock || emailAvailable() ? entryHref("/forgot-password", { mock }) : undefined} />
        )}
      </Card>
      <EntrySwitch text={REGISTER.switchText} link={REGISTER.switchLink} href={entryHref("/login", { next: query.next === undefined ? "/" : next, mock })} />
      {/*
        Umid, 28 Dec: a visitor may look around the app before opening an account. Only from the plain sign-up page: a student
        sent here by a locked step (`?next=`, the second lesson, an AI check, a mock) is asked for the account there.
      */}
      {query.next === undefined && (
        <Link
          href={mockLink("/dashboard", mock)}
          className={cx("mx-auto inline-flex min-h-11 items-center gap-1 px-2 text-body font-medium text-fg-muted underline underline-offset-4", styles.FOCUS_RING)}
          data-testid="register-guest"
        >
          {REGISTER.guestLink}
        </Link>
      )}
    </EntryFrame>
  );
}
