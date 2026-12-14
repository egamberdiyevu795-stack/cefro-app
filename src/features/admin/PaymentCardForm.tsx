"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useHydrated } from "@/components/ds/useHydrated";
import { ADMIN_COPY } from "@/content/copy/admin";
import { FIELD, FIELD_LABEL, QUIET_BUTTON, errorMessage } from "@/features/account/fields";

const copy = ADMIN_COPY.payments;

/** Admin → Payments, "Payment card": the card the bot shows to paying students (PUT /api/admin/payment-card). Owner only. */
export function PaymentCardForm({ initial }: { initial: { number: string; holder: string } | null }) {
  const ready = useHydrated();
  const router = useRouter();
  const numberId = useId();
  const holderId = useId();
  const [number, setNumber] = useState(initial?.number ?? "");
  const [holder, setHolder] = useState(initial?.holder ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/payment-card", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ number, holder }),
      });
      if (!response.ok) return setMessage({ ok: false, text: await errorMessage(response, ADMIN_COPY.students.network) });
      const body = (await response.json()) as { card: { number: string; holder: string } };
      setNumber(body.card.number);
      setHolder(body.card.holder);
      setMessage({ ok: true, text: copy.cardSaved });
      // The red "No card set" notice is drawn by the server: re-read the page so it goes away at once.
      router.refresh();
    } catch {
      setMessage({ ok: false, text: ADMIN_COPY.students.network });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void save(e)} noValidate className="space-y-3" data-testid="payment-card-form">
      <div>
        <label htmlFor={numberId} className={FIELD_LABEL}>
          {copy.cardNumber}
        </label>
        <input id={numberId} inputMode="numeric" autoComplete="off" value={number} onChange={(e) => setNumber(e.target.value)} disabled={!ready} className={FIELD} />
      </div>
      <div>
        <label htmlFor={holderId} className={FIELD_LABEL}>
          {copy.cardHolder}
        </label>
        <input id={holderId} autoComplete="off" value={holder} onChange={(e) => setHolder(e.target.value)} disabled={!ready} className={FIELD} />
      </div>
      <button type="submit" disabled={!ready || busy} className={QUIET_BUTTON}>
        {copy.cardSave}
      </button>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-label text-fg-muted" : "text-label text-danger"}>
          {message.text}
        </p>
      )}
    </form>
  );
}
