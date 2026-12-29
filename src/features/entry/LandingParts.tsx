"use client";

import { useState } from "react";
import { PillAction } from "@/components/ds";
import { LANDING, LANDING_PARTS as PARTS } from "./landing-parts-copy";

/** The exam question in the hero box, and "Boshqa savol", which shows the next part's question. */
export function HeroQuestion({ children }: { children: React.ReactNode }) {
  const [i, setI] = useState(2);
  return (
    <>
      <div className="lp-other">
        <p className="lp-small">
          {LANDING.question}: {PARTS[i].label}
        </p>
        <PillAction variant="quiet" size="sm" onClick={() => setI((i + 1) % PARTS.length)}>
          {LANDING.other}
        </PillAction>
      </div>
      <p className="lp-q" lang="en" aria-live="polite">
        {PARTS[i].question}
      </p>
      <div className="lp-row">
        {children}
      </div>
    </>
  );
}

/** The four parts of the exam as tabs over one example question each. */
export function PartTabs() {
  const [i, setI] = useState(2);
  const part = PARTS[i];
  return (
    <>
      <fieldset className="lp-tabs">
        <legend className="sr-only">Imtihon qismi</legend>
        {PARTS.map((p, n) => (
          <label key={p.label}>
            <input type="radio" name="landing-part" className="sr-only" checked={n === i} onChange={() => setI(n)} />
            {p.label}
          </label>
        ))}
      </fieldset>
      <div className="lp-stage">
        <div className="lp-screen" data-testid="landing-part">
          <p className="lp-small">
            {part.label}: {part.name}
          </p>
          <h3 lang="en">{part.question}</h3>
          {part.pictures.length > 0 && (
            <div className="lp-pics">
              {part.pictures.map(([src, alt]) => (
                // Our own small SVG drawings: nothing for the image optimiser to do.
                // eslint-disable-next-line @next/next/no-img-element
                <img key={src} src={src} alt={alt} width={480} height={360} loading="lazy" />
              ))}
            </div>
          )}
          <ul lang="en">
            {part.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p className="lp-time">{part.time}</p>
        </div>
      </div>
    </>
  );
}
