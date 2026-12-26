import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Card } from "@/components/ds";
import { COST_COPY, TELEGRAM_GATE_COPY } from "@/content/copy/uz";
import { safeNextPath } from "@/features/account/safe-next";
import { TelegramLoginButton } from "@/features/account/TelegramLoginButton";
import { EntryFrame, EntryHeading } from "@/features/entry/EntryFrame";
import { telegramBotName } from "@/server/auth/telegram-plugin";
import { telegramRequiredFor } from "@/server/access/telegram-gate";
import { capturePostHogEvent } from "@/server/analytics/track";
import { findCurrentUserId, isSignedIn } from "@/server/identity/current-user";

export const metadata: Metadata = { title: COST_COPY.telegramTitle };

/**
 * "Telegram orqali kiring": the free-scoring lock's button comes here. Signed in with email → links Telegram to that account;
 * otherwise signs in (or opens an account) with Telegram. 404 while TELEGRAM_LOGIN is off.
 */
export default async function Page(props: PageProps<"/telegram">) {
  const bot = telegramBotName();
  if (!bot) notFound();
  const query = await props.searchParams;
  const next = safeNextPath(query.next);
  // "sabab=darslar": sent here by the lesson gate (server/access/telegram-gate.ts). Already connected: straight back.
  const lessons = query.sabab === "darslar";
  let copy: { title: string; body: string } = { title: COST_COPY.telegramTitle, body: COST_COPY.telegramNeeded };
  if (lessons) {
    const step = next.startsWith("/learn/") ? next.slice("/learn/".length) : "part-2-lesson-0";
    const userId = await findCurrentUserId();
    if (!(await telegramRequiredFor(userId, step))) redirect(next);
    const signedIn = await isSignedIn();
    copy = signedIn ? TELEGRAM_GATE_COPY.email : TELEGRAM_GATE_COPY.visitor;
    // Retention sprint decision 3: gate shown → Telegram connected (user_signed_up/in, method telegram) → next lesson started.
    // More than ~25% stopping here means the gate should be softened.
    if (userId) await capturePostHogEvent(userId, "telegram_gate_shown", { step, account: signedIn ? "email" : "visitor" });
  }
  return (
    <EntryFrame mock={false} back={{ href: "/dashboard", label: "Orqaga" }}>
      <EntryHeading>{copy.title}</EntryHeading>
      <Card>
        <p className="mb-5 text-body text-fg">{copy.body}</p>
        <TelegramLoginButton bot={bot} next={next} />
      </Card>
    </EntryFrame>
  );
}
