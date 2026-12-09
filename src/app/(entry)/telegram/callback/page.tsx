import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card } from "@/components/ds";
import { COST_COPY } from "@/content/copy/uz";
import { TelegramCallback } from "@/features/account/TelegramCallback";
import { EntryFrame, EntryHeading } from "@/features/entry/EntryFrame";
import { telegramBotName } from "@/server/auth/telegram-plugin";

export const metadata: Metadata = { title: COST_COPY.telegramTitle, robots: { index: false } };

/**
 * Where Telegram's Login Widget sends the student after they confirm (redirect mode, see TelegramLoginButton). The page signs
 * in with the data in its address and goes on; on a problem it says so and offers the button again. 404 while TELEGRAM_LOGIN is off.
 */
export default function Page() {
  if (!telegramBotName()) notFound();
  return (
    <EntryFrame mock={false}>
      <EntryHeading>{COST_COPY.telegramTitle}</EntryHeading>
      <Card>
        <TelegramCallback />
      </Card>
    </EntryFrame>
  );
}
