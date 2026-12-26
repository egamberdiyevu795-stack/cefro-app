import { GROWTH_COPY } from "@/content/copy/growth";

/** "Nega CEFRO bepul?": Umid's approved text (8 Dec), shared by the honesty pop-up and the /nega-bepul page. */
export function WhyFree({ inviteEvery, heading = true }: { inviteEvery: number; /** False where the page itself has the title. */ heading?: boolean }) {
  const t = GROWTH_COPY;
  return (
    <div className="flex flex-col gap-3" data-testid="why-free">
      {heading && <h2 className="text-title font-medium tracking-[-0.01em] text-fg">{t.whyTitle}</h2>}
      {t.whyParagraphs.map((text) => (
        <p key={text} className="text-body text-fg">
          {text}
        </p>
      ))}
      <p className="text-body text-fg">{t.whyAsk}</p>
      <ol className="ml-5 list-decimal space-y-1 text-body text-fg">
        {t.whyRequests(inviteEvery).map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ol>
      <p className="text-body text-fg-muted">{t.whyPrivacy}</p>
    </div>
  );
}
