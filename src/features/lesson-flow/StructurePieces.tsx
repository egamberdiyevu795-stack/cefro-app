"use client";

import { Fragment, useState } from "react";
import { cx } from "@/components/ds";
import { segments, type Gloss } from "@/content/lesson-flow/part1-2-pieces";

/*
 * Cross-part building blocks for skeleton / pattern cards and model answers (9 Dec rules, written generic so Parts 1.1,
 * 2 and 3 can use them later; only Part 1.2 uses them now):
 *   - the key phrases are green (the existing soft green), the details a student changes are PURPLE (the `detail` design
 *     tokens), the rest is plain. A detail keeps its chip shape (border + fill), so colour is never the only signal;
 *   - a key phrase can be tapped to show its Uzbek meaning in a small note OUTSIDE the sentence;
 *   - a folded "O’zbekcha" row, closed by default. The caller decides where it may appear: never in memorise rounds or
 *     speaking tasks (those never pass `uz`).
 */

/** A detail chip: purple text on a soft purple fill with a purple border. */
export const DETAIL_CHIP = "rounded-md border border-detail/40 bg-detail-soft px-1 py-px text-detail";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const glossFor = (glosses: readonly Gloss[] | undefined, phrase: string): Gloss | undefined =>
  glosses?.find((g) => g.phrases.some((p) => p.toLowerCase() === phrase.toLowerCase()));

/** Plain text with the green key phrases on the soft green; with `glosses`, a green phrase is a button that opens its meaning. */
export function Greened({ text, green, glosses, active, onTap }: { text: string; green: string[]; glosses?: readonly Gloss[]; active?: string | null; onTap?: (phrase: string) => void }) {
  if (green.length === 0) return <>{text}</>;
  const re = new RegExp(`(\\b(?:${[...green].sort((a, b) => b.length - a.length).map(escape).join("|")})\\b)`, "i");
  return (
    <>
      {text.split(re).map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        if (onTap && glossFor(glosses, part)) {
          const on = active?.toLowerCase() === part.toLowerCase();
          return (
            <button
              key={i}
              type="button"
              aria-expanded={on}
              onClick={() => onTap(part)}
              className={cx("rounded bg-good px-0.5 font-semibold underline decoration-key decoration-2 underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent", on && "ring-2 ring-key")}
              data-testid="p12-green"
              data-gloss="true"
            >
              {part}
            </button>
          );
        }
        return (
          <span key={i} className="rounded bg-good px-0.5 font-semibold" data-testid="p12-green">
            {part}
          </span>
        );
      })}
    </>
  );
}

/** The meaning of the tapped key phrase, under the sentence (not inside it). */
export function GlossNote({ glosses, phrase }: { glosses?: readonly Gloss[]; phrase: string | null }) {
  const gloss = phrase ? glossFor(glosses, phrase) : undefined;
  if (!phrase || !gloss) return null;
  return (
    <p role="status" className="mt-2 rounded-tile bg-well px-3 py-2 text-label" data-testid="p12-gloss">
      <span lang="en" className="font-semibold">
        {phrase}
      </span>
      {" — "}
      <span lang="uz">{gloss.uz}</span>
    </p>
  );
}

/** The sentence(s) of a structure or model: details as purple chips, green key phrases (tappable when `glosses` is given). */
export function StructureText({
  text,
  green,
  glosses,
  testId,
  className,
}: {
  text: string;
  green: string[];
  glosses?: readonly Gloss[];
  testId?: string;
  className?: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const tap = glosses && glosses.length > 0 ? (phrase: string) => setOpen((o) => (o?.toLowerCase() === phrase.toLowerCase() ? null : phrase)) : undefined;
  return (
    <>
      <p lang="en" className={className ?? "text-body leading-8"} data-testid={testId}>
        {segments(text).map((s, i) =>
          s.slot ? (
            <span key={i} className={cx("mx-0.5", DETAIL_CHIP)} data-testid="p12-detail-chip">
              {s.text}
            </span>
          ) : (
            <Greened key={i} text={s.text} green={green} glosses={glosses} active={open} onTap={tap} />
          ),
        )}
      </p>
      <GlossNote glosses={glosses} phrase={open} />
    </>
  );
}

/** The folded "O’zbekcha" row under a skeleton / pattern card: closed by default, tap opens the translation. */
export function FoldedUz({ text }: { text: string }) {
  return (
    <details className="mt-2 rounded-tile bg-well px-3 py-2" data-testid="p12-uz">
      <summary className="cursor-pointer text-label font-semibold">O’zbekcha</summary>
      <p lang="uz" className="mt-1 text-body">
        {text}
      </p>
    </details>
  );
}
