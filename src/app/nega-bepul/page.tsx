import type { Metadata } from "next";
import { Card } from "@/components/ds";
import { GROWTH_COPY } from "@/content/copy/growth";
import { EntryFrame, EntryHeading } from "@/features/entry/EntryFrame";
import { WhyFree } from "@/features/growth/WhyFree";
import { readAccessSettings } from "@/server/access/access-store";

export const metadata: Metadata = { title: GROWTH_COPY.whyTitle };

/*
 * "Nega bepul?": Umid's approved text (8 Dec). Public (a visitor can read it before signing up); the same text opens inside the
 * honesty pop-up. {n} is the admin's "invites for 1 full mock".
 */
export default async function NegaBepulPage() {
  const settings = await readAccessSettings();
  return (
    <EntryFrame back={{ href: "/dashboard", label: "Bosh sahifa" }}>
      <EntryHeading>{GROWTH_COPY.whyTitle}</EntryHeading>
      <Card data-testid="nega-bepul-page">
        <WhyFree inviteEvery={settings.inviteEvery} heading={false} />
      </Card>
    </EntryFrame>
  );
}
