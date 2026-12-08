"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Card, CardHeader, cx } from "@/components/ds";
import { useHydrated } from "@/components/ds/useHydrated";
import { ADMIN_COPY } from "@/content/copy/admin";
import { shareLinkUrl } from "@/domain/growth/share-links";
import { FIELD, FIELD_LABEL, QUIET_BUTTON, errorMessage } from "@/features/account/fields";
import { useOrigin } from "@/features/growth/useCopy";
import { shortDate } from "./students-view";

const copy = ADMIN_COPY.shareLinks;

export interface ShareLinkView {
  id: string;
  name: string;
  slug: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  createdAt: string;
  signUps: number;
  firstAnswers: number;
}

/** Share links: make a named link with UTM tags, copy it, and read the sign-ups and first answers it brought. */
export function ShareLinks({ initial }: { initial: ShareLinkView[] }) {
  const ready = useHydrated();
  const id = useId();
  const [links, setLinks] = useState(initial);
  const [name, setName] = useState("");
  const [source, setSource] = useState("");
  const [medium, setMedium] = useState("");
  const [campaign, setCampaign] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // The address people open is this site's own: read in the browser, so it is right on every domain.
  const origin = useOrigin();

  async function create() {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch("/api/admin/share-links", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ name, utmSource: source, utmMedium: medium, utmCampaign: campaign }),
      });
      if (!response.ok) return setMessage({ ok: false, text: await errorMessage(response, copy.network) });
      const link = ((await response.json()) as { link: ShareLinkView }).link;
      setLinks((current) => [link, ...current]);
      setMessage({ ok: true, text: copy.created(link.name) });
      setName("");
      setSource("");
      setMedium("");
      setCampaign("");
    } catch {
      setMessage({ ok: false, text: copy.network });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Card aria-labelledby={`${id}-new`} data-testid="admin-create-link">
        <CardHeader id={`${id}-new`} title={ADMIN_COPY.nav.shareLinks} />
        <form
          noValidate
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void create();
          }}
        >
          <p className="text-label text-fg-muted">{copy.intro}</p>
          <label className="grid gap-1">
            <span className={FIELD_LABEL}>{copy.nameLabel}</span>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder={copy.namePlaceholder} disabled={!ready || busy} className={cx(FIELD, "max-w-none")} data-testid="link-name" />
          </label>
          <details>
            <summary className="inline-flex min-h-9 cursor-pointer items-center text-label text-fg-muted hover:text-fg">{copy.tagsSummary}</summary>
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              {(
                [
                  [copy.source, source, setSource, "link-source"],
                  [copy.medium, medium, setMedium, "link-medium"],
                  [copy.campaign, campaign, setCampaign, "link-campaign"],
                ] as const
              ).map(([label, value, set, testId]) => (
                <label key={testId} className="grid gap-1">
                  <span className={FIELD_LABEL}>{label}</span>
                  <input type="text" value={value} onChange={(e) => set(e.target.value)} maxLength={64} disabled={!ready || busy} className={cx(FIELD, "max-w-none")} data-testid={testId} />
                </label>
              ))}
            </div>
            <p className="mt-2 text-caption text-fg-muted">{copy.tagsHint}</p>
          </details>
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={!ready || busy || name.trim() === ""} className={QUIET_BUTTON} data-testid="create-link">
              {busy ? copy.creating : copy.create}
            </button>
            {message && (
              <p role={message.ok ? "status" : "alert"} className={cx("text-label", message.ok ? "text-fg" : "text-danger")}>
                {message.text}
              </p>
            )}
          </div>
        </form>
      </Card>

      <Card aria-labelledby={`${id}-list`} data-testid="admin-link-list">
        <CardHeader id={`${id}-list`} title={copy.listTitle} />
        {links.length === 0 ? (
          <p className="text-label text-fg-muted">{copy.empty}</p>
        ) : (
          <ul className="flex flex-col gap-3">
            {links.map((link) => (
              <li key={link.id}>
                <LinkRow link={link} url={origin ? shareLinkUrl(origin, link) : ""} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

function LinkRow({ link, url }: { link: ShareLinkView; url: string }) {
  const ready = useHydrated();
  const [state, setState] = useState<"idle" | "copied" | "byHand">("idle");
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copyLink() {
    let ok = false;
    try {
      await navigator.clipboard.writeText(url);
      ok = true;
    } catch {
      input.current?.select();
    }
    setState(ok ? "copied" : "byHand");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState("idle"), 2500);
  }

  return (
    <article className="rounded-tile bg-well p-4" data-testid="share-link" data-slug={link.slug}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="min-w-0 break-words text-body font-semibold text-fg">{link.name}</h3>
        <p className="text-caption text-fg-muted">{copy.createdOn(shortDate(link.createdAt))}</p>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <input ref={input} readOnly value={url} aria-label={copy.linkLabel(link.name)} onFocus={(e) => e.currentTarget.select()} className={cx(FIELD, "min-w-0 max-w-none flex-1 font-mono text-caption")} data-testid="link-url" />
        <button type="button" disabled={!ready || !url} onClick={() => void copyLink()} className={QUIET_BUTTON} data-testid="copy-link">
          {state === "copied" ? copy.copied : copy.copy}
        </button>
      </div>
      {state === "byHand" && (
        <p role="status" className="mt-1 text-caption text-fg-muted">
          {copy.copyByHand}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-tile bg-card px-3 py-2">
          <dt className="text-caption text-fg-muted">{copy.signUps}</dt>
          <dd className="text-title font-semibold tabular-nums text-fg" data-testid="link-signups">
            {link.signUps}
          </dd>
        </div>
        <div className="rounded-tile bg-card px-3 py-2">
          <dt className="text-caption text-fg-muted">{copy.firstAnswers}</dt>
          <dd className="text-title font-semibold tabular-nums text-fg" data-testid="link-first-answers">
            {link.firstAnswers}
          </dd>
        </div>
      </dl>
    </article>
  );
}
