"use client";

import { useRouter } from "next/navigation";
import { PillAction } from "@/components/ds";
import { markPart2Finished } from "@/features/lesson-flow/finished";

/** “Part 2 ni tugatish”: the link back from the retest result. It marks Part 2 as finished (in this browser) and goes home. */
export function FinishPart2Link({ href }: { href: string }) {
  const router = useRouter();
  return (
    <PillAction
      variant="quiet"
      icon="check"
      onClick={() => {
        markPart2Finished();
        router.push(href);
      }}
      testId="finish-part2"
    >
      Part 2 ni tugatish
    </PillAction>
  );
}
