import { cx } from "./cx";

/**
 * An exam part's own number, large, in place of a picture (owner, 26 Dec: four pictures side by side were noise). Decorative: the
 * card always says "Part 1.1" in words too. `quiet`: a part that is closed for now.
 */
export function PartNumber({ part, quiet = false, className }: { part: string; quiet?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cx("block select-none text-[2.25rem] font-medium leading-none tracking-[-0.04em] lg:text-[2.5rem] tabular-nums", quiet ? "text-fg-subtle" : "text-fg", className)}>
      {part}
    </span>
  );
}
