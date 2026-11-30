"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { Card, CardHeader, cx, styles } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { ADMIN_COPY as copy } from "@/content/copy/uz";
import { leftLabel, type Left } from "@/domain/access";
import { FIELD, FIELD_LABEL, QUIET_BUTTON, errorMessage } from "@/features/account/fields";

/*
 * The admin panel's cost controls (app/admin/page.tsx, ADMIN_EMAILS only): the kill switch and "Mock qo’shish" by user
 * code. Every change goes to /api/admin and is checked and logged on the server.
 */

const DANGER_BUTTON = cx(styles.PILL_DANGER, "disabled:cursor-not-allowed disabled:opacity-60");

export function KillSwitch({ stored, env }: { stored: boolean; env: boolean }) {
  const router = useRouter();
  const ready = useHydrated();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const on = stored || env;

  async function set(next: boolean) {
    if (next && !window.confirm(copy.killConfirm)) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/kill-switch", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ on: next }),
      });
      if (!response.ok) return setError(await errorMessage(response));
      router.refresh();
    } catch {
      setError(copy.network);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card aria-labelledby={`${id}-title`} data-testid="admin-kill-switch" data-on={on ? "true" : "false"}>
      <CardHeader id={`${id}-title`} title={copy.killTitle} />
      <p className="text-body text-fg" role="status">
        {on ? copy.killOn : copy.killOff}
      </p>
      {env && <p className="mt-2 text-label text-fg-muted">{copy.killEnv}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={!ready || busy}
          onClick={() => void set(!stored)}
          className={stored ? QUIET_BUTTON : DANGER_BUTTON}
          data-testid="kill-switch-toggle"
        >
          {stored ? copy.killTurnOff : copy.killTurnOn}
        </button>
        {error && (
          <p role="alert" className="text-label text-fg">
            {error}
          </p>
        )}
      </div>
    </Card>
  );
}

export function AddMocksByCode() {
  const router = useRouter();
  const ready = useHydrated();
  const id = useId();
  const [code, setCode] = useState("");
  const [mocks, setMocks] = useState("5");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function add() {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/credits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ userCode: code, mocks: Number(mocks) }),
      });
      if (!response.ok) return setMessage({ ok: false, text: await errorMessage(response) });
      const { student } = (await response.json()) as { student: { email: string; summary: { mocksLeft: Left } } };
      setMessage({ ok: true, text: copy.added(Number(mocks), student.email, `${leftLabel(student.summary.mocksLeft)} mock`) });
      setCode("");
      router.refresh();
    } catch {
      setMessage({ ok: false, text: copy.network });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card aria-labelledby={`${id}-title`} data-testid="admin-add-mocks">
      <CardHeader id={`${id}-title`} title={copy.creditsTitle} />
      <p className="mb-4 text-label text-fg-muted">{copy.creditsHelp}</p>
      <form
        noValidate
        className="grid gap-4 sm:grid-cols-[1fr_7rem_auto] sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          void add();
        }}
      >
        <label className="grid gap-1">
          <span className={FIELD_LABEL}>{copy.codeLabel}</span>
          <input
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={!ready || busy}
            className={cx(FIELD, "font-mono")}
            data-testid="credit-code"
          />
        </label>
        <label className="grid gap-1">
          <span className={FIELD_LABEL}>{copy.mocksLabel}</span>
          <input type="number" inputMode="numeric" value={mocks} onChange={(e) => setMocks(e.target.value)} disabled={!ready || busy} className={FIELD} data-testid="credit-mocks" />
        </label>
        <button type="submit" disabled={!ready || busy || !code.trim()} className={QUIET_BUTTON} data-testid="credit-add">
          {copy.add}
        </button>
      </form>
      {message && (
        <p role={message.ok ? "status" : "alert"} className="mt-3 text-label text-fg">
          {message.text}
        </p>
      )}
    </Card>
  );
}
