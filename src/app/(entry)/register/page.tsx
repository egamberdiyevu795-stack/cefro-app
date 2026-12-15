import type { Metadata } from "next";
import { Card, DemoLabel, styles } from "@/components/ds";
import { cx } from "@/components/ds/cx";
import { AuthForm } from "@/features/account/AuthForm";
import { TelegramLoginButton } from "@/features/account/TelegramLoginButton";
import { telegramBotName } from "@/server/auth/telegram-plugin";
import { safeNextPath } from "@/features/account/safe-next";
import { WELCOME_PATH } from "@/features/entry/welcome";
import { isMockQuery } from "@/features/demo/demo-mode";
import { REGISTER, entryHref } from "@/features/entry/content";
import { emailAvailable } from "@/server/email/email";
import { EntryFrame, EntryHeading, EntrySwitch } from "@/features/entry/EntryFrame";

export const metadata: Metadata = { title: "Hisob ochish" };

/**
 * Create account ("Natijalaringizni saqlang"). Owner, 12 Dec: Telegram first. While Telegram login is on, the big blue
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
    <EntryFrame mock={mock}>
      {mock && <DemoLabel variant="entry" className="w-fit bg-card" />}
      <section className="space-y-3">
        <EntryHeading>{REGISTER.heading}</EntryHeading>
        <p className="text-lead text-fg-muted">{REGISTER.line}</p>
      </section>
      <Card>
        {bot ? (
          <div className="space-y-4">
            <TelegramLoginButton bot={bot} next={next} />
            {/* A plain <details>: opens without scripts on a slow connection; keyboard and screen readers get it for free. */}
            <details className="group" data-testid="register-email">
              <summary
                className={cx(
                  "mx-auto block w-fit cursor-pointer list-none rounded-full px-3 py-2 text-center text-label text-fg-muted underline underline-offset-4 hover:text-fg [&::-webkit-details-marker]:hidden group-open:hidden",
                  styles.FOCUS_RING,
                )}
              >
                {REGISTER.emailLink}
              </summary>
              <div className="pt-2">
                <AuthForm mode="register" next={next} mock={mock} forgotHref={mock || emailAvailable() ? entryHref("/forgot-password", { mock }) : undefined} />
              </div>
            </details>
          </div>
        ) : (
          <AuthForm mode="register" next={next} mock={mock} forgotHref={mock || emailAvailable() ? entryHref("/forgot-password", { mock }) : undefined} />
        )}
      </Card>
      <EntrySwitch text={REGISTER.switchText} link={REGISTER.switchLink} href={entryHref("/login", { next: query.next === undefined ? "/" : next, mock })} />
    </EntryFrame>
  );
}
