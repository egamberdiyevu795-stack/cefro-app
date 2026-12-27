import Link from "next/link";
import { Icon, PartNumber, SegmentBar, cx, styles } from "@/components/ds";
import { OFFER_COPY } from "@/content/copy/offer";
import type { PartOffer } from "@/domain/part-offer";
import { levelOfBand } from "@/features/history/view-model";

/** One exam part: its latest level and band (null: nothing scored in it yet), and what it offers today. */
export type ExamPartTileView = {
  part: string;
  name: string;
  band: number | null;
  bandLabel: string | null;
  /** Null: the part has no task yet. The card says "Tez kunda" and has no link. */
  href: string | null;
  /** Set on the one recommended part (first visit). */
  recommendation?: string;
  /** What this part offers today (free, used, paid…; domain/part-offer.ts; owner, 12 Dec). */
  offer?: PartOffer;
};

/** Part 3 is scored 0–6, the others 0–5. */
const topBand = (p: ExamPartTileView) => (p.part === "Part 3" ? 6 : 5);

/**
 * "Imtihon qismlari" on Home (owner's choice, 26 Dec): four cards in one row on desktop, two by two on phones, each led by its
 * number. A card does ONE thing: the whole of it opens that part's practice. (It used to hold a level, a price, a link to the
 * lessons and a button; the lessons have their own card and tab.) A part whose AI check is paid says so before the tap.
 */
export function ExamParts({ parts, className }: { parts: readonly ExamPartTileView[]; className?: string }) {
  return (
    <section aria-labelledby="parts-title" className={className}>
      <h2 id="parts-title" className="mb-3 text-title font-medium tracking-[-0.01em] text-fg">
        Imtihon qismlari
      </h2>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {parts.map((p) => (
          <li key={p.part} data-testid="part-tile">
            {p.href === null ? (
              <div className="flex h-full flex-col rounded-card bg-card p-4 shadow-card sm:p-6">
                <Content p={p} />
              </div>
            ) : (
              <Link
                href={p.href}
                className={cx("group flex h-full flex-col rounded-card bg-card p-4 shadow-card transition-transform duration-300 ease-settle hover:-translate-y-1 sm:p-6", styles.FOCUS_RING)}
              >
                <Content p={p} />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Content({ p }: { p: ExamPartTileView }) {
  const paid = p.offer?.kind === "paid";
  const scored = p.band !== null && p.bandLabel !== null;
  return (
    <>
      <span className="flex items-start justify-between">
        <PartNumber part={p.part.replace("Part ", "")} quiet={paid && !scored} />
        {p.href !== null && <Icon name="chevronRight" size={18} className="text-fg-subtle transition-transform duration-300 group-hover:translate-x-1" />}
      </span>
      <h3 className="mt-3 text-body font-semibold text-fg">
        <span className="sr-only">{p.part}: </span>
        {p.name}
      </h3>
      <span className="mt-0.5 text-label text-fg-muted">{scored ? `${levelOfBand(p.bandLabel!)} · Ball ${p.band}` : p.href === null ? "Tez kunda" : (p.recommendation ?? "Hali sinab ko’rilmagan")}</span>
      <SegmentBar filled={p.band ?? 0} total={topBand(p)} className="mt-3" />
      {offerLine(p.offer) && (
        <span className="mt-auto flex items-center gap-1 pt-3 text-label text-fg-muted" data-testid="tile-offer">
          {paid && <Icon name="lock" size={12} className="shrink-0" />}
          {offerLine(p.offer)}
        </span>
      )}
    </>
  );
}

/** Today's free tries, or that the AI check is paid: said on the card, before the tap (owner, 12 Dec). */
function offerLine(offer: PartOffer | undefined): string | null {
  if (offer?.kind === "free") return OFFER_COPY.tileFreeLine(offer.left);
  if (offer?.kind === "paid") return OFFER_COPY.tilePaidLine;
  if (offer?.kind === "has") return offer.plan ? OFFER_COPY.tilePlanLine : OFFER_COPY.badgeOwn(offer.left);
  if (offer?.kind === "used") return OFFER_COPY.badgeUsed;
  if (offer?.kind === "telegram") return OFFER_COPY.badgeTelegram;
  return null;
}
