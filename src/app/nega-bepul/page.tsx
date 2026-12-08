import type { Metadata } from "next";
import { Card, PillButton } from "@/components/ds";
import { GROWTH_COPY } from "@/content/copy/growth";
import { EntryFrame } from "@/features/entry/EntryFrame";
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
    <EntryFrame>
      <main id="main" className="flex flex-col gap-4 pb-8" data-testid="nega-bepul-page">
        <Card>
          <WhyFree inviteEvery={settings.inviteEvery} headingLevel={1} />
        </Card>
        <div>
          <PillButton href="/dashboard" variant="quiet">
            {GROWTH_COPY.whyBack}
          </PillButton>
        </div>
      </main>
    </EntryFrame>
  );
}
