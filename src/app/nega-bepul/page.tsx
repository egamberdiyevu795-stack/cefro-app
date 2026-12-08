import type { Metadata } from "next";
import { Card, PillButton } from "@/components/ds";
import { GROWTH_COPY } from "@/content/copy/growth";
import { EntryFrame } from "@/features/entry/EntryFrame";

export const metadata: Metadata = { title: GROWTH_COPY.whyTitle };

/*
 * "Nega bepul?": a short, honest page on why CEFRO is free now. Public (a visitor can read it before signing up) and static.
 * The text is in content/copy/growth.ts (placeholders until the owner's own Uzbek is pasted there).
 */
export default function NegaBepulPage() {
  return (
    <EntryFrame>
    <main id="main" className="flex flex-col gap-4 pb-8" data-testid="nega-bepul-page">
      <h1 className="text-title font-medium tracking-[-0.01em] text-fg">{GROWTH_COPY.whyTitle}</h1>
      <p className="text-body text-fg-muted">{GROWTH_COPY.whyIntro}</p>
      <Card>
        <div className="flex flex-col gap-3">
          {GROWTH_COPY.whyParagraphs.map((text) => (
            <p key={text} className="text-body text-fg">
              {text}
            </p>
          ))}
        </div>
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
