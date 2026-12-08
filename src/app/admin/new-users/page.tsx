import type { Metadata } from "next";
import { ADMIN_COPY } from "@/content/copy/admin";
import { AdminFrame } from "@/features/admin/AdminFrame";
import { NewUsersForm } from "@/features/admin/NewUsersForm";
import { ADMIN_METADATA, adminOrNotFound } from "../guard";
import { readAccessSettings } from "@/server/access/access-store";

export const metadata: Metadata = { title: "Admin · New users", ...ADMIN_METADATA };

/** Admin → New users: what every new account gets, and the invite rule. Owner only. */
export default async function AdminNewUsersPage() {
  const admin = await adminOrNotFound(true);
  return (
    <AdminFrame admin={admin} active="/admin/new-users" title={ADMIN_COPY.nav.newUsers}>
      <NewUsersForm initial={await readAccessSettings()} />
    </AdminFrame>
  );
}
