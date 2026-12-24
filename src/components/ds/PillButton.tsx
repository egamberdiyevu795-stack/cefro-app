import Link from "next/link";
import { cx } from "./cx";
import { Icon, type IconName } from "./Icon";
import { FOCUS_RING, ICON_BUTTON } from "./styles";

type Variant = "primary" | "quiet" | "light" | "outline" | "danger";
type Size = "lg" | "md" | "sm";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  quiet: "bg-well text-fg hover:bg-line",
  // For pills that sit on a `well` surface (e.g. exam-part tiles), where `quiet` would disappear.
  light: "bg-card text-fg hover:bg-line",
  // Secondary action beside a primary one (the lesson's "Orqaga" next to "Davom etish"): outlined, never filled.
  outline: "border border-fg-subtle bg-transparent text-fg hover:bg-well",
  // Destructive confirm (Leave class, Close class, Delete everything): red on its soft red, never black.
  danger: "bg-danger-soft text-danger hover:bg-danger-soft/70",
};

const SIZES: Record<Size, string> = {
  // The one main action of a full-screen step (practice: "Tayyorlanishni boshlash", "Tugatish"): 48 px, easy to hit on a phone.
  lg: "h-12 gap-2 px-6 text-body",
  md: "h-11 gap-2 px-5 text-body",
  sm: "h-9 gap-1.5 px-3.5 text-label",
};

/** Every pill sinks a little under the finger (150 ms) and changes shape on the one curve (300 ms). */
const PILL_MOTION =
  "[transition:max-width_300ms_var(--ease-settle),scale_150ms_var(--ease-settle),background-color_150ms,color_150ms] enabled:active:scale-[0.96] [a&]:active:scale-[0.96]";

/** Pill-shaped link. Primary = near-black; quiet = grey well (like "View detailed report"); light = card-white on a well. */
export function PillButton({
  href,
  variant = "primary",
  size = "md",
  icon,
  label,
  className,
  onClick,
  prefetch,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  /** Accessible name, when the visible text alone is ambiguous (e.g. several "Mashq qilish" pills). */
  label?: string;
  className?: string;
  /** Runs as the link is followed (e.g. to show that the next page is loading). */
  onClick?: () => void;
  /** `true`: the whole next page (with its server data) is fetched as soon as the pill is on screen, so a tap opens it at once. */
  prefetch?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      prefetch={prefetch}
      aria-label={label}
      className={cx(
        // 15 Dec (owner's motion reference): a tap is felt, the pill sinks a little.
        PILL_MOTION,
        "inline-flex items-center justify-center rounded-full font-medium",
        SIZES[size],
        FOCUS_RING,
        VARIANTS[variant],
        className,
      )}
    >
      {icon && <Icon name={icon} size={size === "sm" ? 14 : 16} />}
      {children}
    </Link>
  );
}

/**
 * The same pill as a `<button>`, for actions that stay on the page (start, finish, try again). `type="submit"` makes it
 * a form's submit button (sign in, create account); the form's own `onSubmit` handles it then, so `onClick` is optional.
 */
export function PillAction({
  onClick,
  type = "button",
  variant = "primary",
  size = "md",
  icon,
  disabled,
  autoFocus,
  className,
  testId,
  label,
  state = "idle",
  children,
}: {
  /**
   * What the tap led to. `busy`: the pill closes into a circle with a spinner; `done`: it opens again in blue with a tick.
   * The words stay for screen readers. (idle → pressed → busy → done, the owner's reference, 23 Dec.)
   */
  state?: "idle" | "busy" | "done";
  /** `data-testid`, for the browser tests. */
  testId?: string;
  /** Accessible name when the visible text alone is ambiguous. */
  label?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  variant?: Variant;
  size?: Size;
  icon?: IconName;
  disabled?: boolean;
  autoFocus?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || state === "busy"}
      aria-busy={state === "busy" || undefined}
      data-state={state}
      autoFocus={autoFocus}
      data-testid={testId}
      aria-label={label}
      className={cx(
        PILL_MOTION,
        "inline-flex max-w-full items-center justify-center rounded-full font-medium disabled:cursor-not-allowed",
        state !== "busy" && "disabled:opacity-60",
        SIZES[size],
        FOCUS_RING,
        state === "done" ? "bg-accent text-white" : VARIANTS[variant],
        className,
        state === "busy" && "mx-auto max-w-12 overflow-hidden px-0!",
      )}
    >
      {state === "busy" ? (
        <>
          <span aria-hidden="true" className="size-5 shrink-0 animate-spin rounded-full border-2 border-current border-r-transparent" />
          <span className="sr-only">{children}</span>
        </>
      ) : (
        <>
          {state === "done" ? <Icon name="check" size={18} className="check-pop" /> : icon && <Icon name={icon} size={size === "sm" ? 14 : 16} />}
          {children}
        </>
      )}
    </button>
  );
}

/** Round icon-only button (top bar bell, row menus). `label` is its accessible name. */
export function IconButton({ icon, label, size = 32, className }: { icon: IconName; label: string; size?: number; className?: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      style={{ width: size, height: size }}
      className={cx(ICON_BUTTON, className)}
    >
      <Icon name={icon} size={18} />
    </button>
  );
}
