import { timeLeftText } from "@/content/lesson-flow/map";

/** "X / Y tugallandi · ~N daqiqa qoldi" under a part's name in Darslar; the time part wraps as one piece on a narrow phone and is left out once nothing is left. */
export function PartProgressLine({ done, total, minutes, testId }: { done: number; total: number; minutes: number; testId: string }) {
  const left = timeLeftText(minutes);
  return (
    <span className="block text-caption text-fg-muted" data-testid={testId}>
      <span className="tabular-nums">
        {done} / {total} tugallandi
      </span>
      {left && (
        <>
          {" · "}
          <span className="whitespace-nowrap" data-testid={`${testId}-time`}>
            {left}
          </span>
        </>
      )}
    </span>
  );
}
