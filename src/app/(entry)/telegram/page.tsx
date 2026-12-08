import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/ds";
import { COST_COPY } from "@/content/copy/uz";
import { safeNextPath } from "@/features/account/safe-next";
import { TelegramLoginButton } from "@/features/account/TelegramLoginButton";
import { EntryFrame, EntryHeading } from "@/features/entry/EntryFrame";
import { telegramBotName } from "@/server/auth/telegram-plugin";

export const metadata: Metadata = { title: COST_COPY.telegramTitle };

/**
 * "Telegram orqali kiring": the free-scoring lock's button comes here. Signed in with email → links Telegram to that account;
 * otherwise signs in (or opens an account) with Telegram. 404 while TELEGRAM_LOGIN is off.
 */
export default async function Page(props: PageProps<"/telegram">) {
  const bot = telegramBotName();
  if (!bot) notFound();
  const next = safeNextPath((await props.searchParams).next);
  return (
    <EntryFrame mock={false}>
      <EntryHeading>{COST_COPY.telegramTitle}</EntryHeading>
      <Card>
        <p className="mb-5 text-body text-fg">{COST_COPY.telegramNeeded}</p>
        <TelegramLoginButton bot={bot} next={next} />
      </Card>
    </EntryFrame>
  );
}
