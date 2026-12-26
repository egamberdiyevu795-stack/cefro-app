import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Card, DemoLabel } from "@/components/ds";
import { AuthForm } from "@/features/account/AuthForm";
import { TelegramLoginButton } from "@/features/account/TelegramLoginButton";
import { telegramBotName } from "@/server/auth/telegram-plugin";
import { safeNextPath } from "@/features/account/safe-next";
import { isMockQuery } from "@/features/demo/demo-mode";
import { SIGN_IN, entryHref } from "@/features/entry/content";
import { mockLink } from "@/features/demo/demo-mode";
import { EntryFrame, EntryHeading, EntrySwitch } from "@/features/entry/EntryFrame";
import { emailAvailable } from "@/server/email/email";
import { isSignedIn } from "@/server/identity/current-user";

export const metadata: Metadata = { title: "Kirish" };

/**
 * Sign in ("Xush kelibsiz"): email, password, "Parolni unutdingizmi?" (only when this server can send the email; always in mock
 * mode), the black "Kirish". `?next=` (a path on this site) is where the student goes after it. Someone already signed in
 * goes straight there (17 Dec recording: a signed-in student opened an old link and signed in a second time).
 */
export default async function Page(props: PageProps<"/login">) {
  const query = await props.searchParams;
  const next = safeNextPath(query.next);
  const mock = isMockQuery(query);
  if (!mock && (await isSignedIn())) redirect(next === "/" ? "/dashboard" : next);
  const bot = mock ? null : telegramBotName();
  return (
    <EntryFrame mock={mock} back={{ href: mockLink("/", mock), label: "Orqaga" }}>
      {mock && <DemoLabel variant="entry" className="w-fit bg-card" />}
      <EntryHeading>{SIGN_IN.heading}</EntryHeading>
      <Card>
        {bot && (
          <div className="mb-5 space-y-4">
            <TelegramLoginButton bot={bot} next={next} />
            <p className="text-center text-label text-fg-muted">yoki email bilan</p>
          </div>
        )}
        <AuthForm mode="login" next={next} mock={mock} forgotHref={mock || emailAvailable() ? entryHref("/forgot-password", { mock }) : undefined} />
      </Card>
      <EntrySwitch text={SIGN_IN.switchText} link={SIGN_IN.switchLink} href={entryHref("/register", { next, mock })} />
    </EntryFrame>
  );
}
