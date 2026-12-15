import type { Metadata } from "next";
import { isMockPack, productById } from "@/config/pricing";
import { Card, CardHeader } from "@/components/ds";
import { ADMIN_COPY } from "@/content/copy/admin";
import { AdminFrame } from "@/features/admin/AdminFrame";
import { ApprovePayment } from "@/features/admin/ApprovePayment";
import { dateTime, shortDate } from "@/features/admin/students-view";
import { ADMIN_METADATA, adminOrNotFound } from "../guard";
import { listPurchaseRequests, type PurchaseRequestRow } from "@/server/access/purchase-requests";
import { adminChatConfigured } from "@/server/telegram/bot";
import { readPaymentCard } from "@/server/access/payment-card";
import { PaymentCardForm } from "@/features/admin/PaymentCardForm";

export const metadata: Metadata = { title: "Admin · Payments", ...ADMIN_METADATA };

const copy = ADMIN_COPY.payments;

/** Admin → Payments: every payment request (site tap or bot Start), with who, when, how to reach them, and Approve. Owner only. */
export default async function AdminPaymentsPage() {
  const admin = await adminOrNotFound(true);
  const [rows, card] = await Promise.all([listPurchaseRequests(), readPaymentCard()]);
  const open = rows.filter((r) => !r.approvedAt);
  const done = rows.filter((r) => r.approvedAt);
  return (
    <AdminFrame admin={admin} active="/admin/payments" title={ADMIN_COPY.nav.payments}>
      <p className="text-label text-fg-muted">{copy.intro}</p>
      {!adminChatConfigured() && (
        <p role="alert" className="rounded-lg bg-danger-soft p-3 text-label font-semibold text-danger" data-testid="payments-no-admin-chat">
          {copy.noAdminChat}
        </p>
      )}
      <Card aria-labelledby="card-title" data-testid="payments-card">
        <CardHeader id="card-title" title={copy.cardTitle} />
        <p className="mb-3 text-label text-fg-muted">{copy.cardIntro}</p>
        {!card && (
          <p role="alert" className="mb-3 rounded-lg bg-danger-soft p-3 text-label font-semibold text-danger" data-testid="payments-no-card">
            {copy.cardMissing}
          </p>
        )}
        <PaymentCardForm initial={card} />
      </Card>
      <Card aria-labelledby="open-title" data-testid="payments-open">
        <CardHeader id="open-title" title={`${copy.openTitle} (${open.length})`} />
        {open.length === 0 ? <p className="text-label text-fg-muted">{copy.none}</p> : <Rows rows={open} approve />}
      </Card>
      {done.length > 0 && (
        <Card aria-labelledby="done-title" data-testid="payments-done">
          <CardHeader id="done-title" title={`${copy.doneTitle} (${done.length})`} />
          <Rows rows={done} />
        </Card>
      )}
    </AdminFrame>
  );
}

function Rows({ rows, approve = false }: { rows: PurchaseRequestRow[]; approve?: boolean }) {
  return (
    <ul className="divide-y divide-line">
      {rows.map((r) => {
        const chat = r.telegramUsername ? `https://t.me/${r.telegramUsername}` : r.telegramChatId ? `tg://user?id=${r.telegramChatId}` : null;
        return (
          <li key={r.id} className="py-3" data-testid="payment-row">
            <p className="text-body font-semibold text-fg">{r.name || r.telegramName || r.email || r.userId}</p>
            {r.email && <p className="text-label text-fg">{r.email}</p>}
            <p className="mt-1 text-label text-fg-muted">
              {r.kind === "access" ? copy.access : isMockPack(r.packageId) ? copy.purchaseMock(productById(r.packageId)?.mocks ?? 1) : copy.purchase} · {dateTime(r.updatedAt)} · {copy.taps(r.taps)}
              {r.reason ? ` · ${copy.reason(r.reason)}` : ""}
            </p>
            <p className="text-label text-fg-muted">
              {[r.viaSite && copy.viaSite, r.viaTelegram && copy.viaTelegram].filter(Boolean).join(" · ")}
              {!r.viaTelegram && ` · ${copy.notInBot}`}
            </p>
            {r.planUntil && <p className="text-label text-fg-muted">{copy.planUntil(shortDate(r.planUntil))}</p>}
            {chat && (
              <a href={chat} className="mt-1 inline-block text-label font-semibold text-fg underline" target="_blank" rel="noreferrer">
                {copy.openChat}
                {r.telegramUsername ? ` (@${r.telegramUsername})` : ""}
              </a>
            )}
            {r.approvedAt && <p className="text-label text-fg-muted">{copy.approved(r.approvedBy ?? "", dateTime(r.approvedAt))}</p>}
            {approve && <ApprovePayment id={r.id} />}
          </li>
        );
      })}
    </ul>
  );
}
