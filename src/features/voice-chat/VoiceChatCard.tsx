import { Card, PillButton, cx } from "@/components/ds";
import { LogoMark } from "@/components/ds/LogoLockup";
import { VOICE_COPY as copy } from "@/content/copy/voice";
import { attemptOfSession } from "@/domain/voice-chat";

/** The way in, on Home and on Mashq. Shown only to who may use it (server/voice-chat/access.ts). A quiet button: the page keeps its own black one. */
export function VoiceChatCard({ className, mockId = null }: { className?: string; /** On a result page: the coach goes over that mock, or that one answer (`answerSession`). */ mockId?: string | null }) {
  return (
    <Card aria-labelledby="voice-chat-title" className={cx("flex items-center gap-4", className)} data-testid="voice-chat-card">
      <LogoMark className="size-11 shrink-0 text-fg" />
      <div className="min-w-0 flex-1">
        <h2 id="voice-chat-title" className="text-title font-medium text-fg">
          {mockId ? copy.coachTitle : copy.title}
        </h2>
        <p className="mt-0.5 text-body text-fg-muted">{!mockId ? copy.cardText : attemptOfSession(mockId) !== null ? copy.answerText : copy.coachText}</p>
        <PillButton href={mockId ? `/practice/talk?mock=${encodeURIComponent(mockId)}` : "/practice/talk"} variant="quiet" size="md" icon="mic" className="mt-3">
          {mockId ? copy.coachButton : copy.cardButton}
        </PillButton>
      </div>
    </Card>
  );
}
