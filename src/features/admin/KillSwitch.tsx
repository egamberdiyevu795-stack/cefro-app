"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Card, CardHeader, cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { ADMIN_COPY } from "@/content/copy/admin";
import { QUIET_BUTTON, errorMessage } from "@/features/account/fields";

const copy = ADMIN_COPY.kill;
const DANGER_BUTTON = cx(styles.PILL_DANGER, "disabled:cursor-not-allowed disabled:opacity-60");

/** Pause or resume all AI scoring (owner only). Every change goes to /api/admin/kill-switch and is checked and logged there. */
export function KillSwitch({ stored, env }: { stored: boolean; env: boolean }) {
  const router = useRouter();
  const ready = useHydrated();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const on = stored || env;

  async function set(next: boolean) {
    if (next && !window.confirm(copy.confirm)) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/kill-switch", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ on: next }),
      });
      if (!response.ok) return setError(await errorMessage(response, ADMIN_COPY.students.network));
      router.refresh();
    } catch {
      setError(ADMIN_COPY.students.network);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card aria-labelledby={`${id}-title`} data-testid="admin-kill-switch" data-on={on ? "true" : "false"}>
      <CardHeader id={`${id}-title`} title={copy.title} />
      <p className="text-body text-fg" role="status">
        {on ? copy.on : copy.off}
      </p>
      {env && <p className="mt-2 text-label text-fg-muted">{copy.env}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" disabled={!ready || busy} onClick={() => void set(!stored)} className={stored ? QUIET_BUTTON : DANGER_BUTTON} data-testid="kill-switch-toggle">
          {stored ? copy.turnOff : copy.turnOn}
        </button>
        {error && (
          <p role="alert" className="text-label text-danger">
            {error}
          </p>
        )}
      </div>
    </Card>
  );
}
