import { cx } from "./cx";

/** The one page title (28/600), above the cards on a tab or in the first card of a page with a single task. 36 px is for scores only. */
export function PageTitle({ className, children, ...rest }: React.ComponentProps<"h1">) {
  return (
    <h1 className={cx("text-heading font-semibold tracking-[-0.02em] text-fg", className)} {...rest}>
      {children}
    </h1>
  );
}
