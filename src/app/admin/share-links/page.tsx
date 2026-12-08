import type { Metadata } from "next";
import { ADMIN_COPY } from "@/content/copy/admin";
import { AdminFrame } from "@/features/admin/AdminFrame";
import { ShareLinks } from "@/features/admin/ShareLinks";
import { ADMIN_METADATA, adminOrNotFound } from "../guard";
import { listShareLinks } from "@/server/growth/share-links";

export const metadata: Metadata = { title: "Admin · Share links", ...ADMIN_METADATA };

/** Admin → Share links: named links with UTM tags, a copy button, and sign-ups and first answers per link. Owner only. */
export default async function AdminShareLinksPage() {
  const admin = await adminOrNotFound(true);
  return (
    <AdminFrame admin={admin} active="/admin/share-links" title={ADMIN_COPY.nav.shareLinks}>
      <ShareLinks initial={await listShareLinks()} />
    </AdminFrame>
  );
}
