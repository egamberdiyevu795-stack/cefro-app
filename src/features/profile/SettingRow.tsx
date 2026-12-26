import { Icon, cx, styles } from "@/components/ds";

/**
 * One setting as one line: its name, its value now, and a chevron. A tap opens it in place. A plain <details>, so it works
 * before (and without) JavaScript, and what is inside stays in the page for the browser's own search.
 */
export function SettingRow({ title, value, open = false, testId, children }: { title: string; value?: React.ReactNode; open?: boolean; testId: string; children: React.ReactNode }) {
  return (
    <details className="group border-b border-line last:border-b-0" open={open} data-testid={testId}>
      <summary className={cx("flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-tile py-2 [&::-webkit-details-marker]:hidden", styles.FOCUS_RING)}>
        <h3 className="min-w-0 flex-1 text-body font-medium text-fg">{title}</h3>
        {value && <span className="max-w-[45%] truncate text-right text-label text-fg-muted">{value}</span>}
        <Icon name="chevronDown" size={18} className="shrink-0 text-fg-subtle transition-transform duration-300 ease-settle group-open:rotate-180" />
      </summary>
      <div className="pb-5 pt-1">{children}</div>
    </details>
  );
}
