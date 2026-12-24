import { Icon, cx } from "@/components/ds";

export type PartState = "done" | "progress" | undefined;

/**
 * The one progress bar for "the answer being built", the same in every part (24 Dec; Parts 1.1, 1.2 and 3 each had their
 * own): equal segments, a small label under each. Grey = not reached, pale blue = being built now, blue with a tick = done.
 * `share` (0–1) is how far a segment in progress is filled.
 */
export function PartBar({ parts, label, testId }: { parts: readonly { name: string; state: PartState; share?: number }[]; label: string; testId?: string }) {
  return (
    <ol aria-label={label} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${parts.length}, minmax(0, 1fr))` }} data-testid={testId}>
      {parts.map(({ name, state, share = 0.4 }) => {
        const filled = state === "done" ? 1 : state === "progress" ? share : 0;
        return (
          <li key={name} className="min-w-0" data-state={state ?? "empty"} aria-current={state === "progress" ? "step" : undefined}>
            <span className={cx("block h-1.5 overflow-hidden rounded-full", state === "progress" ? "bg-accent/20" : "bg-selected")}>
              {filled > 0 && <span className="bar-fill block h-full rounded-full bg-accent" style={{ width: `${filled * 100}%` }} />}
            </span>
            <span
              className={cx(
                "mt-1 flex items-center justify-center gap-0.5 text-[0.6875rem] leading-3",
                state === "progress" ? "font-bold text-fg" : state === "done" ? "font-normal text-fg" : "font-normal text-fg-muted",
              )}
            >
              {state === "done" && <Icon name="check" size={10} className="shrink-0" />}
              <span className="truncate">{name}</span>
              {state === "done" && <span className="sr-only">tayyor</span>}
              {state === "progress" && <span className="sr-only">hozir shu qism</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
