"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useHydrated } from "@/components/ds/useHydrated";
import { ADMIN_COPY } from "@/content/copy/admin";
import { QUIET_BUTTON, errorMessage } from "@/features/account/fields";

const copy = ADMIN_COPY.payments;

/** "Approve payment" on /admin/payments: opens the plan for the request's account (POST /api/admin/payments), then reloads. */
export function ApprovePayment({ id }: { id: string }) {
  const router = useRouter();
  const ready = useHydrated();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function approve() {
    if (!window.confirm(copy.confirm)) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ id }),
      });
      if (response.status === 409) {
        const body = (await response.json().catch(() => null)) as { reason?: string } | null;
        setError(body?.reason === "already_done" ? copy.alreadyDone : copy.noAccount);
        return;
      }
      if (!response.ok) return setError(await errorMessage(response, ADMIN_COPY.students.network));
      router.refresh();
    } catch {
      setError(ADMIN_COPY.students.network);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-3">
      <button type="button" disabled={!ready || busy} onClick={() => void approve()} className={QUIET_BUTTON} data-testid="payment-approve">
        {busy ? copy.approving : copy.approve}
      </button>
      {error && (
        <p role="alert" className="text-label text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
