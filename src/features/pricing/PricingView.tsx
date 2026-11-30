"use client";

import { useState } from "react";
import { Card, Icon, PillAction, PillButton, cx } from "@/components/ds";
import { PRICING_COPY as copy } from "@/content/pricing/placeholder-copy";
import { formatSom, type PackageView } from "@/domain/pricing/offer";

/**
 * The paywall screen: one selectable list of packages (radio cards; side by side from 1024 px) and one black button.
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

      <fieldset className="grid gap-3 lg:grid-cols-3" data-testid="packages">
        <legend className="sr-only">{copy.listLabel}</legend>
        {packages.map((p) => (
          <label
            key={p.id}
            data-testid={`package-${p.id}`}
            className="flex cursor-pointer items-start gap-3 rounded-card bg-card p-4 shadow-card ring-2 ring-transparent transition-shadow has-[:checked]:ring-primary has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent lg:flex-col lg:p-6"
          >
            <input
              type="radio"
              name="package"
              value={p.id}
              checked={selected === p.id}
              onChange={() => setSelected(p.id)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 rounded-full border-2 border-fg-subtle bg-card peer-checked:border-[6px] peer-checked:border-primary"
            />
            <span className="flex min-w-0 flex-1 items-start justify-between gap-3 lg:w-full lg:flex-col lg:justify-start">
              <span className="min-w-0">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-title font-medium text-fg">{copy.mocksCount(p.mocks)}</span>
                  {p.recommended && <span className="rounded-full bg-well px-2 py-0.5 text-caption font-medium text-fg">{copy.recommended}</span>}
                </span>
                <span className="mt-0.5 block text-label text-fg-muted">{copy.perMock(formatSom(p.perMock))}</span>
              </span>
              <span className="shrink-0 text-right lg:text-left">
                <span className="block text-title font-medium text-fg lg:text-heading">{copy.somAmount(formatSom(p.price))}</span>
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
        ))}
      </fieldset>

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
        <div
          className="mt-3 flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-tile bg-well px-4 text-center text-label text-fg-muted lg:aspect-[16/7]"
          data-testid="result-image"
        >
          {copy.resultImageSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={copy.resultImageSrc} alt={copy.resultImageAlt} className="size-full object-cover" />
          ) : (
            copy.resultImageSlot
          )}
        </div>
        <p className="mt-2 text-caption text-fg-muted">{copy.resultCaption}</p>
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
                  <td className="py-2 pr-2">{row.cefro}</td>
                  <td className="py-2">{row.offline}</td>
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
