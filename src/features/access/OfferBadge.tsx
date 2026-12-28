import { Icon, cx } from "@/components/ds";
import { OFFER_COPY as t } from "@/content/copy/offer";
import type { PartOffer } from "@/domain/part-offer";

/** The small label on a part card (Mashq) and a part tile (Home). Null: no label (an open part). */
export function offerBadge(offer: PartOffer | undefined): { text: string; locked: boolean } | null {
  if (!offer) return null;
  switch (offer.kind) {
    case "free":
      return { text: t.badgeFree(offer.left), locked: false };
    case "has":
      return { text: offer.plan ? t.badgePlan(offer.left) : t.badgeOwn(offer.left), locked: false };
    case "used":
      return { text: t.badgeUsed, locked: false };
    case "telegram":
      return { text: t.badgeTelegram, locked: false };
    case "paid":
      return { text: t.badgePaid, locked: true };
    case "open":
      return null;
  }
}

export function OfferBadge({ offer, onWell = false }: { offer: PartOffer | undefined; onWell?: boolean }) {
  const badge = offerBadge(offer);
  if (!badge) return null;
  // Open right now (free, or paid for): the app's one positive green, so it stands out from the grey level and "Pullik" labels (owner, 27 Dec).
  const free = offer!.kind === "free" || offer!.kind === "telegram" || offer!.kind === "has";
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-label",
        free ? "bg-lime font-semibold text-on-lime" : cx("font-medium text-fg-muted", onWell ? "bg-card" : "bg-well"),
      )}
      data-testid="offer-badge"
      data-kind={offer!.kind}
    >
      {badge.locked && <Icon name="lock" size={12} />}
      {badge.text}
    </span>
  );
}
