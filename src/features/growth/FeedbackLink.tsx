import { cx, styles } from "@/components/ds";
import { FEEDBACK_TELEGRAM_URL, GROWTH_COPY } from "@/content/copy/growth";

/** "Fikr bildirish": a quiet link to the CEFRO Telegram bot (t.me/Cefrobot), after results and on the dashboard. */
export function FeedbackLink({ className }: { className?: string }) {
  return (
    <p className={className}>
      <a
        href={FEEDBACK_TELEGRAM_URL}
        target="_blank"
        rel="noopener noreferrer"
        className={cx("inline-flex min-h-11 items-center text-label text-fg-muted underline underline-offset-4 hover:text-fg", styles.FOCUS_RING)}
        data-testid="feedback-link"
      >
        {GROWTH_COPY.feedbackLink}
      </a>
    </p>
  );
}
