import Link from "next/link";
import { cx, styles } from "@/components/ds";
import { FEEDBACK_TELEGRAM_URL, GROWTH_COPY } from "@/content/copy/growth";
import { NEGA_BEPUL_HREF } from "./links";

const LINK = cx("inline-flex min-h-11 items-center text-label text-fg-muted underline underline-offset-4 hover:text-fg", styles.FOCUS_RING);

/** Two quiet links for the dashboard and the Account page: "Nega bepul?" and "Fikr bildirish" (the Telegram bot). */
export function GrowthLinks({ className }: { className?: string }) {
  return (
    <p className={cx("flex flex-wrap items-center gap-x-5", className)} data-testid="growth-links">
      <Link href={NEGA_BEPUL_HREF} className={LINK} data-testid="nega-bepul-link">
        {GROWTH_COPY.whyLinkDashboard}
      </Link>
      <a href={FEEDBACK_TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className={LINK} data-testid="feedback-link">
        {GROWTH_COPY.feedbackLink}
      </a>
    </p>
  );
}
