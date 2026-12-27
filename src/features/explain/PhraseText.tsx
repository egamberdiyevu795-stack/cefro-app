import { cx } from "@/components/ds/cx";
import type { SayLine } from "./level-up";
import { phraseBits } from "./phrases";

/** The blue words to learn: the one highlight of the result page. `box-decoration-clone`: the fill is whole on every line. */
export const PHRASE_MARK = "rounded-md bg-accent-soft px-1.5 py-0.5 text-accent-strong [-webkit-box-decoration-break:clone] [box-decoration-break:clone]";

/** A sentence to memorise: blue words, grey gaps with what goes in them. */
export function PhraseText({ line, className }: { line: SayLine; className?: string }) {
  return (
    <p lang="en" className={cx("font-semibold", className)} data-testid="phrase">
      {phraseBits(line).map((bit, i) =>
        bit.kind === "phrase" ? (
          <span key={i}>
            <span className={PHRASE_MARK}>{bit.text}</span>{" "}
          </span>
        ) : (
          <span key={i} className="whitespace-nowrap">
            <span lang="uz" className="rounded-md bg-well px-2 py-0.5 font-medium text-fg-muted">
              {bit.label}
            </span>
            {bit.after}{" "}
          </span>
        ),
      )}
    </p>
  );
}
