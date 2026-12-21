import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ds";
import { ADMIN_COPY } from "@/content/copy/admin";
import { AdminFrame } from "@/features/admin/AdminFrame";
import { BroadcastForm } from "@/features/admin/BroadcastForm";
import { adminChatConfigured } from "@/server/telegram/bot";
import { ADMIN_METADATA, adminOrNotFound } from "../guard";

export const metadata: Metadata = { title: "Admin · Bot message", ...ADMIN_METADATA };

const copy = ADMIN_COPY.broadcast;

/** Admin → Bot message: one message from the owner to quiet students, through the bot (server/telegram/broadcast.ts). Owner only. */
export default async function AdminBroadcastPage() {
  const admin = await adminOrNotFound(true);
  return (
    <AdminFrame admin={admin} active="/admin/broadcast" title={ADMIN_COPY.nav.broadcast}>
      <Card aria-labelledby="broadcast-title" data-testid="broadcast-card">
        <CardHeader id="broadcast-title" title={copy.title} />
        <ul className="mb-3 list-disc space-y-1 pl-5 text-label text-fg-muted">
          {copy.rules.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        {!adminChatConfigured() && (
          <p role="alert" className="mb-3 rounded-lg bg-danger-soft p-3 text-label font-semibold text-danger">
            {copy.noAdminChat}
          </p>
        )}
        <BroadcastForm />
      </Card>
    </AdminFrame>
  );
}
