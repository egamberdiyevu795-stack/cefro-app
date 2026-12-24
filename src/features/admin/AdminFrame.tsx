import Link from "next/link";
import { ADMIN_COPY } from "@/content/copy/admin";
import { FEATURE_FLAGS } from "@/config/features";
import { cx, styles } from "@/components/ds";
import { AppShell } from "@/features/shell/AppShell";
import type { Admin } from "@/server/access/admin";

/** The pages of the admin, in order. `owner`: only the owner sees and may open it. */
export const ADMIN_PAGES = [
  { href: "/admin", label: ADMIN_COPY.nav.overview, owner: false },
  { href: "/admin/students", label: ADMIN_COPY.nav.students, owner: false },
  { href: "/admin/new-users", label: ADMIN_COPY.nav.newUsers, owner: true },
  { href: "/admin/share-links", label: ADMIN_COPY.nav.shareLinks, owner: true },
  { href: "/admin/feedback", label: ADMIN_COPY.nav.feedback, owner: true },
  { href: "/admin/payments", label: ADMIN_COPY.nav.payments, owner: true },
  { href: "/admin/broadcast", label: ADMIN_COPY.nav.broadcast, owner: true },
  { href: "/admin/voice", label: ADMIN_COPY.nav.voice, owner: true },
  { href: "/admin/tekshiruv", label: ADMIN_COPY.nav.review, owner: true },
] as const;

/**
 * The frame of every admin page: the app shell, the title, who is signed in, and a row of links, one per page. The nav is a real
 * list of links (each page is its own address), so a page can be opened, reloaded and shared on its own.
 */
export function AdminFrame({ admin, active, title, children }: { admin: Admin; active: string; title: string; children: React.ReactNode }) {
  const owner = admin.role === "owner";
  return (
    <AppShell flags={FEATURE_FLAGS} account="real" back={false} activeHref="/profile">
      <h1 className="mb-1 text-title font-medium tracking-[-0.01em] text-fg">{title}</h1>
      <p className="mb-3 text-label text-fg-muted">
        {admin.email} · {owner ? ADMIN_COPY.roleOwner : ADMIN_COPY.roleManager}
      </p>
      <nav aria-label="Admin pages" className="mb-5">
        <ul className="flex flex-wrap gap-x-1 gap-y-1">
          {ADMIN_PAGES.filter((p) => owner || !p.owner).map((p) => (
            <li key={p.href}>
              <Link
                href={p.href}
                aria-current={p.href === active ? "page" : undefined}
                data-testid={`admin-nav-${p.href.split("/").pop() || "overview"}`}
                className={cx(
                  "inline-flex min-h-9 items-center rounded-full px-4 text-label font-medium",
                  p.href === active ? "bg-primary text-on-primary" : "bg-well text-fg hover:bg-line",
                  styles.FOCUS_RING,
                )}
              >
                {p.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className="mx-auto flex max-w-2xl flex-col gap-4 lg:mx-0">{children}</div>
    </AppShell>
  );
}
