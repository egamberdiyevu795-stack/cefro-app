"use client";

import { useState } from "react";
import { Card, Icon, PillAction, PillButton, cx } from "@/components/ds";
import { PRICING } from "@/config/pricing";
import { PRICING_COPY as copy } from "@/content/copy/uz";
import { formatSom, type PackageView } from "@/domain/pricing/offer";
import { ResultCarousel } from "./ResultCarousel";

/**
 * The paywall screen: the one-time trial block ("Birinchi marta? Sinab ko’ring", before the first purchase only), then the
 * "Paketlar" group (radio cards; side by side from 1024 px), all in ONE radio group, and one black button.
 * Everything that depends on the clock, the account or the bot is decided on the server and passed in, so the first
 * paint is the final one.
 */
export function PricingView({
  packages,
  offerPill,
  hrefs,
  initialId,
}: {
  packages: readonly PackageView[];
  /** The grey offer pill's text, or null when the offer is over (no pill). */
  offerPill: string | null;
  /** The Telegram link per package id, or null while the bot is not configured. */
  hrefs: Readonly<Record<string, string>> | null;
  initialId: string;
}) {
  const [selected, setSelected] = useState(initialId);
  const href = hrefs?.[selected];
  const trial = packages.filter((p) => p.group === "trial");
  const group = packages.filter((p) => p.group === "package");
  const cheapest = group.length ? Math.min(...group.map((p) => p.perMock)) : null;
  const fill = (text: string) =>
    text.replace("{cefroPrice}", cheapest === null ? "—" : formatSom(cheapest)).replace("{offlinePrice}", formatSom(PRICING.offlineMockPrice));

  return (
    <div className="mx-auto grid w-full max-w-2xl gap-4 lg:max-w-4xl" data-testid="pricing">
      <header className="px-1">
        <p className="text-label text-fg-muted" data-testid="pricing-eyebrow">
          {copy.eyebrow}
        </p>
        <h1 className="mt-1 text-heading font-medium tracking-[-0.01em] text-fg">{copy.title}</h1>
        <p className="mt-1 text-lead text-fg-muted">{copy.subtitle}</p>
        {offerPill && (
          <p className="mt-3 inline-flex rounded-full bg-well px-3 py-1 text-label font-medium text-fg" data-testid="offer-pill">
            {offerPill}
          </p>
        )}
      </header>

      <div className="grid gap-4" data-testid="packages">
        {trial.length > 0 && (
          <fieldset className="grid gap-3 rounded-card bg-well p-3 lg:p-4" data-testid="trial-block">
            <legend className="float-left mb-1 w-full px-1 text-title font-medium text-fg">{copy.trialTitle}</legend>
            {trial.map((p) => (
              <PackageRow key={p.id} p={p} selected={selected} onSelect={setSelected} note={copy.trialOnce} />
            ))}
          </fieldset>
        )}
        <fieldset className="grid gap-3" data-testid="package-group">
          <legend className="float-left mb-1 w-full px-1 text-title font-medium text-fg">{copy.packagesTitle}</legend>
          <div className="grid gap-3 lg:grid-cols-3">
            {group.map((p) => (
              <PackageRow key={p.id} p={p} selected={selected} onSelect={setSelected} note={copy.perMock(formatSom(p.perMock))} />
            ))}
          </div>
        </fieldset>
      </div>

      <Card aria-labelledby="each-mock-title">
        <h2 id="each-mock-title" className="text-title font-medium text-fg">
          {copy.eachMockTitle}
        </h2>
        <ul className="mt-3 grid gap-2">
          {copy.eachMockItems.map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-body text-fg">
              <span aria-hidden="true" className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-good text-fg">
                <Icon name="check" size={12} />
              </span>
              {item}
            </li>
          ))}
        </ul>
      </Card>

      <Card aria-labelledby="result-title">
        <h2 id="result-title" className="text-title font-medium text-fg">
          {copy.resultTitle}
        </h2>
        <ResultCarousel slides={copy.resultImages} caption={copy.resultCaption} dotLabel={copy.resultDot} />
      </Card>

      <Card>
        <details data-testid="compare">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 text-title font-medium text-fg [&::-webkit-details-marker]:hidden">
            {copy.compareTitle}
            <Icon name="chevronDown" size={16} className="shrink-0 text-fg-subtle" />
          </summary>
          <table className="mt-2 w-full text-left text-body text-fg">
            <thead>
              <tr className="text-label text-fg-muted">
                <th scope="col" className="py-2 pr-2 font-medium">
                  <span className="sr-only">{copy.compareColumns.label || copy.compareTitle}</span>
                </th>
                <th scope="col" className="py-2 pr-2 font-medium">
                  {copy.compareColumns.cefro}
                </th>
                <th scope="col" className="py-2 font-medium">
                  {copy.compareColumns.offline}
                </th>
              </tr>
            </thead>
            <tbody>
              {copy.compareRows.map((row) => (
                <tr key={row.label} className="border-t border-line">
                  <th scope="row" className="py-2 pr-2 text-label font-medium text-fg-muted">
                    {row.label}
                  </th>
                  <td className="py-2 pr-2">{fill(row.cefro)}</td>
                  <td className="py-2">{fill(row.offline)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </Card>

      <div className={cx("flex flex-col gap-2 lg:items-center")}>
        {href ? (
          <PillButton href={href} size="lg" className="w-full lg:w-auto lg:min-w-80">
            {copy.buy}
          </PillButton>
        ) : (
          <>
            <PillAction size="lg" disabled testId="buy-button" className="w-full lg:w-auto lg:min-w-80">
              {copy.buy}
            </PillAction>
            <p className="text-label text-fg-muted" data-testid="buy-note">
              {copy.buyUnavailable}
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/** One radio card: the mock count (and "Tavsiya"), a grey line under it, the price and the crossed-out later price. */
function PackageRow({ p, selected, onSelect, note }: { p: PackageView; selected: string; onSelect: (id: string) => void; note: string }) {
  return (
    <label
      data-testid={`package-${p.id}`}
      className="flex cursor-pointer items-start gap-3 rounded-card bg-card p-4 shadow-card ring-2 ring-transparent transition-shadow has-[:checked]:ring-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent lg:p-5"
    >
      <input type="radio" name="package" value={p.id} checked={selected === p.id} onChange={() => onSelect(p.id)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className="mt-0.5 size-5 shrink-0 rounded-full border-2 border-fg-subtle bg-card peer-checked:border-[6px] peer-checked:border-primary"
      />
      <span className="flex min-w-0 flex-1 items-start justify-between gap-3">
        <span className="min-w-0">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-title font-medium text-fg">{copy.mocksCount(p.mocks)}</span>
            {p.recommended && <span className="rounded-full bg-well px-2 py-0.5 text-caption font-medium text-fg">{copy.recommended}</span>}
          </span>
          <span className="mt-0.5 block text-label text-fg-muted">{note}</span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-title font-medium text-fg">{copy.somAmount(formatSom(p.price))}</span>
          {p.laterPrice !== null && (
            <span className="block">
              <s aria-hidden="true" className="text-caption text-fg-muted">
                {copy.somAmount(formatSom(p.laterPrice))}
              </s>
              <span className="sr-only">{copy.laterPriceSr(formatSom(p.laterPrice))}</span>
            </span>
          )}
        </span>
      </span>
    </label>
  );
}
