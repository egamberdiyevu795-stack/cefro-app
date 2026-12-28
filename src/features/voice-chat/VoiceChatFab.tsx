import Link from "next/link";
import { Icon, cx, styles } from "@/components/ds";
import { LogoMark } from "@/components/ds/LogoLockup";
import { VOICE_COPY as copy } from "@/content/copy/voice";

/**
 * "Cefro bilan suhbat" as a round button that floats at the bottom right of Home and Mashq (owner, 27 Dec): always in reach of the thumb,
 * never one more card in the list. White, not black: the page keeps its one black button. The small microphone says it is a voice talk
 * (the mark alone reads as a logo). Never over a recording, a lesson or a mock.
 *
 * Its place and size are inline styles on purpose: every class adds to the CSS that each page carries (scripts/ci/perf-budget.mjs), and only
 * the few who may talk to Cefro ever see this button.
 */
export function VoiceChatFab() {
  return (
    <Link
      href="/practice/talk"
      aria-label={copy.title}
      title={copy.title}
      data-testid="voice-chat-fab"
      className={cx("fixed z-10 flex items-center justify-center rounded-full bg-card text-fg", styles.FOCUS_RING)}
      style={{ right: 16, bottom: "calc(5.25rem + env(safe-area-inset-bottom))", width: 56, height: 56, boxShadow: "0 6px 24px rgb(0 0 0 / 0.18)" }}
    >
      <LogoMark className="size-8" />
      <span className="absolute flex size-5 items-center justify-center rounded-full bg-accent text-white" style={{ right: 6, bottom: 6 }} aria-hidden="true">
        <Icon name="mic" size={11} />
      </span>
    </Link>
  );
}
