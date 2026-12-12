import type { Metadata } from "next";
import { Card, DemoLabel } from "@/components/ds";
import { AuthForm } from "@/features/account/AuthForm";
import { TelegramLoginButton } from "@/features/account/TelegramLoginButton";
import { telegramBotName } from "@/server/auth/telegram-plugin";
import { safeNextPath } from "@/features/account/safe-next";
import { WELCOME_PATH } from "@/features/entry/welcome";
import { isMockQuery } from "@/features/demo/demo-mode";
import { REGISTER, entryHref } from "@/features/entry/content";
import { EntryFrame, EntryHeading, EntrySwitch } from "@/features/entry/EntryFrame";

export const metadata: Metadata = { title: "Hisob ochish" };

/**
 * Create account ("Natijalaringizni saqlang"): email and password ("Kamida 8 ta belgi."), the black "Hisob ochish". No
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
        {bot && (
          <div className="mb-5 space-y-4">
            <TelegramLoginButton bot={bot} next={next} />
            <p className="text-center text-label text-fg-muted">yoki email bilan</p>
          </div>
        )}
        <AuthForm mode="register" next={next} mock={mock} />
      </Card>
      <EntrySwitch text={REGISTER.switchText} link={REGISTER.switchLink} href={entryHref("/login", { next: query.next === undefined ? "/" : next, mock })} />
    </EntryFrame>
  );
}
