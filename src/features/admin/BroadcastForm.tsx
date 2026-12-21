"use client";

import { useId, useState } from "react";
import { useHydrated } from "@/components/ds/useHydrated";
import { ADMIN_COPY } from "@/content/copy/admin";
import { FIELD, FIELD_LABEL, QUIET_BUTTON, errorMessage } from "@/features/account/fields";

const copy = ADMIN_COPY.broadcast;
const MAX_ROUNDS = 20;

type Status = { ok: boolean; text: string } | null;

async function post(text: string, mode: "count" | "test" | "send"): Promise<Response> {
  return fetch("/api/admin/broadcast", {
    method: "POST",
    headers: { "content-type": "application/json" },
    credentials: "same-origin",
    body: JSON.stringify({ text, mode }),
  });
}

/**
 * Admin → Bot message. Three steps, in order: write → "Send test to me" (the admin chat) → "Send to N students".
 * The send button only appears after a test of the same text, with the count from the server.
 */
export function BroadcastForm() {
  const ready = useHydrated();
  const textId = useId();
  const [text, setText] = useState("");
  const [testedText, setTestedText] = useState<string | null>(null);
  const [count, setCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const tested = testedText !== null && testedText === text;

  async function test() {
    setBusy(true);
    setStatus(null);
    try {
      const response = await post(text, "test");
      if (!response.ok) return setStatus({ ok: false, text: await errorMessage(response, ADMIN_COPY.students.network) });
      const body = (await response.json()) as { mode: string; ok?: boolean; reason?: string };
      if (body.mode !== "test" || !body.ok) return setStatus({ ok: false, text: body.reason === "no-admin-chat" ? copy.noAdminChat : copy.testFailed });
      const counted = await post(text, "count");
      setCount(counted.ok ? ((await counted.json()) as { count: number }).count : null);
      setTestedText(text);
      setStatus({ ok: true, text: copy.testSent });
    } catch {
      setStatus({ ok: false, text: ADMIN_COPY.students.network });
    } finally {
      setBusy(false);
    }
  }

  async function sendAll() {
    if (!window.confirm(copy.confirm(count ?? 0))) return;
    setBusy(true);
    setStatus(null);
    let sent = 0;
    let failed = 0;
    try {
      for (let round = 0; round < MAX_ROUNDS; round += 1) {
        const response = await post(text, "send");
        if (!response.ok) return setStatus({ ok: false, text: await errorMessage(response, ADMIN_COPY.students.network) });
        const body = (await response.json()) as { mode: string; sent?: number; failed?: number; remaining?: number };
        if (body.mode !== "send") return setStatus({ ok: false, text: copy.testFailed });
        sent += body.sent ?? 0;
        failed += body.failed ?? 0;
        setStatus({ ok: true, text: copy.progress(sent, failed, body.remaining ?? 0) });
        if (!body.remaining) break;
      }
      setStatus({ ok: true, text: copy.done(sent, failed) });
      setCount(0);
    } catch {
      setStatus({ ok: false, text: ADMIN_COPY.students.network });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3" data-testid="broadcast-form">
      <div>
        <label htmlFor={textId} className={FIELD_LABEL}>
          {copy.textLabel}
        </label>
        <textarea id={textId} rows={6} maxLength={1500} value={text} onChange={(e) => setText(e.target.value)} disabled={!ready || busy} className={FIELD} />
        <p className="mt-1 text-label text-fg-muted">{copy.textHint}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void test()} disabled={!ready || busy || text.trim().length === 0} className={QUIET_BUTTON} data-testid="broadcast-test">
          {copy.test}
        </button>
        {tested && count !== null && count > 0 && (
          <button type="button" onClick={() => void sendAll()} disabled={!ready || busy} className={QUIET_BUTTON} data-testid="broadcast-send">
            {copy.send(count)}
          </button>
        )}
      </div>
      {tested && count === 0 && <p className="text-label text-fg-muted">{copy.nobody}</p>}
      {status && (
        <p role={status.ok ? "status" : "alert"} className={status.ok ? "text-label text-fg-muted" : "text-label text-danger"}>
          {status.text}
        </p>
      )}
    </div>
  );
}
