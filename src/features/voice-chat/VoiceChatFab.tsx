import Link from "next/link";
import { Icon, cx, styles } from "@/components/ds";
import { LogoMark } from "@/components/ds/LogoLockup";
import { VOICE_COPY as copy } from "@/content/copy/voice";

/**
 * "Cefro bilan suhbat" as a round button that floats at the bottom right of Home and Mashq (owner, 27 Dec): always in reach of the thumb,
 * never one more card in the list. White, not black: the page keeps its one black button. The small microphone says it is a voice talk
 * (the mark alone reads as a logo). From 768 px it carries its name. Never over a recording, a lesson or a mock.
 */
export function VoiceChatFab() {
  return (
    <Link
      href="/practice/talk"
      aria-label={copy.title}
      data-testid="voice-chat-fab"
      className={cx(
        "fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-10 flex size-14 items-center justify-center rounded-full bg-card text-fg shadow-[0_6px_24px_rgb(0_0_0/0.18)] transition-transform duration-150 ease-settle active:scale-[0.94]",
        "md:right-8 md:bottom-8 md:w-auto md:gap-3 md:pl-3.5 md:pr-5",
        styles.FOCUS_RING,
      )}
    >
      <span className="relative" aria-hidden="true">
        <LogoMark className="size-8" />
        <span className="absolute -bottom-1.5 -right-1.5 flex size-5 items-center justify-center rounded-full bg-accent text-white ring-2 ring-card">
          <Icon name="mic" size={11} />
        </span>
      </span>
      <span className="hidden text-body font-medium md:inline" aria-hidden="true">
        {copy.title}
      </span>
    </Link>
  );
}
