import Link from "next/link";
import { Card, Icon, PillButton, cx, styles } from "@/components/ds";
import { OFFER_COPY as t } from "@/content/copy/offer";
import type { PerPart } from "@/domain/access";
import { freeParts, paidParts, type PartOffer } from "@/domain/part-offer";
import type { ExamPartId } from "@/domain/speaking/exam-part";

/**
 * "Sizga bepul" (owner, 12 Dec): the first thing on Mashq says what is free today and what is not, before the student taps a
 * part. Students used to open Part 1.1 or 1.2, meet the paid lock there, and leave without knowing Part 2 was free; others
 * opened the free Part 2 and did not start, not knowing it was one try or how it works. So the card names the free part, how
 * many tries are left today, the timing and the microphone question, and lists the paid parts with the packages link.
 *
 * States: a free try left (its black button opens a random topic of that part), today's tries used (lessons instead), the
 * Telegram sign-in needed first (the brief asks for it), or nothing free (lessons are). `primary`: the card's button is the
 * page's black one (when the mock card has none).
 */
export function FreeOfferCard({
  offers,
  startHref,
  timing,
  primary,
  className,
}: {
  offers: PerPart<PartOffer>;
  /** Where each free part's button goes (a random topic of that part). */
  startHref: (part: ExamPartId) => string;
  /** Each part's timing ("1 daqiqa tayyorlanish · 2 daqiqa gapirish"). */
  timing: (part: ExamPartId) => string;
  primary: boolean;
  className?: string;
}) {
  const free = freeParts(offers);
  const paid = paidParts(offers);
  // Nothing limited for this account (an unlimited account, or limits off): nothing to explain.
  if (free.length === 0 && paid.length === 0) return null;
  const withTry = free.filter((p) => offers[p].kind === "free");
  const waiting = free.filter((p) => offers[p].kind === "telegram");
  const variant = primary ? "primary" : "quiet";

  let title: string;
  let body: string;
  let how: string | null = null;
  let button: { href: string; label: string } | null = null;
  if (withTry.length > 0) {
    const first = withTry[0];
    const left = withTry.reduce((sum, p) => sum + (offers[p].kind === "free" ? (offers[p] as { left: number }).left : 0), 0);
    title = t.freeTitle(withTry);
    body = t.freeBody(left);
    how = t.freeHow(timing(first));
    button = { href: startHref(first), label: t.freeButton(first) };
  } else if (waiting.length > 0) {
    title = t.freeTitle(waiting);
    body = t.telegramBody;
    button = { href: startHref(waiting[0]), label: t.telegramButton(waiting[0]) };
  } else if (free.length > 0) {
    const perDay = Math.max(...free.map((p) => (offers[p].kind === "used" ? (offers[p] as { perDay: number }).perDay : 0)));
    title = t.usedTitle(free);
    body = t.usedBody(perDay);
    button = { href: "/lessons", label: t.usedButton };
  } else {
    title = t.noneTitle;
    body = t.noneBody;
    button = { href: "/lessons", label: t.usedButton };
  }

  return (
    <Card aria-labelledby="free-offer-title" className={className} data-testid="free-offer">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-well text-fg">
          <Icon name={withTry.length > 0 || waiting.length > 0 ? "mic" : "book"} size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="free-offer-title" className="text-body font-semibold text-fg">
            {title}
          </h2>
          <p className="mt-1 text-body text-fg-muted">{body}</p>
          {how && <p className="mt-2 text-label text-fg-muted" data-testid="free-offer-how">{how}</p>}
        </div>
      </div>
      {button && (
        <div className="mt-4">
          <PillButton href={button.href} variant={variant} size="lg" className="w-full sm:w-auto" prefetch={false}>
            {button.label}
          </PillButton>
        </div>
      )}
      {paid.length > 0 && paid.length < 4 && (
        <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-3 text-label text-fg-muted" data-testid="free-offer-paid">
          <Icon name="lock" size={14} className="shrink-0" />
          <span>{t.paidLine(paid)}</span>
          <Link href="/pricing" className={cx("font-medium text-fg underline underline-offset-2", styles.FOCUS_RING)}>
            {t.pricingLink}
          </Link>
        </p>
      )}
    </Card>
  );
}

/** The small label on a part card (Mashq) and a part tile (Home). Null: no label (an open part). */
export function offerBadge(offer: PartOffer | undefined): { text: string; locked: boolean } | null {
  if (!offer) return null;
  switch (offer.kind) {
    case "free":
      return { text: t.badgeFree(offer.left), locked: false };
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
  // Free right now: the app's one positive green, so it stands out from the grey level and "Pullik" labels (owner, 27 Dec).
  const free = offer!.kind === "free" || offer!.kind === "telegram";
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
