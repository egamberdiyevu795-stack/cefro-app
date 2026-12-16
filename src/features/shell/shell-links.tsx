import Link from "next/link";
import { Icon, WordmarkLink, cx, styles } from "@/components/ds";
import { mockLink } from "@/features/demo/demo-mode";

/*
 * The two links every app page's frame draws (src/features/shell/AppShell.tsx): the wordmark and "Bosh sahifa". They live
 * here, on their own, because a page's browser JavaScript includes every client component that its server modules import,
 * used or not. When AppShell took them from features/result/sections.tsx and features/dashboard/sections.tsx, every page
 * with the frame (pricing, practice, Darslar, profile...) shipped the result page, the lesson player and the scoring
 * schemas (zod): about 250 KB compressed that those pages never run. The old modules re-export them.
 */

export function BackLink({ mock = false, href, label = "Bosh sahifa" }: { mock?: boolean; href?: string; label?: string }) {
  return (
    <Link href={href ?? mockLink("/dashboard", mock)} className={cx("inline-flex min-h-11 items-center gap-1 text-label text-fg-muted hover:text-fg", styles.FOCUS_RING)}>
      <Icon name="chevronDown" size={14} className="rotate-90" />
      {label}
    </Link>
  );
}

export function Wordmark({
  className = "flex",
  mock = false,
  href,
  variant,
}: {
  className?: string;
  mock?: boolean;
  href?: string;
  variant?: "full" | "mark";
}) {
  return <WordmarkLink href={href ?? mockLink("/dashboard", mock)} className={className} variant={variant} />;
}
