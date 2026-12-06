"use client";

import { useEffect, useState } from "react";
import { PillAction } from "@/components/ds";
import { track } from "@/features/speaking-practice/lib/analytics";
import { ShortcutSheet } from "./ShortcutSheet";

/** “Mashq qilish” on a fix card: opens the practice sheet over the result (level 2). Logs that a shortcut was shown and opened. */
export function PracticeButton({ shortcut, taskId, className }: { shortcut: string; taskId?: string | null; className?: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    track("shortcut_shown", { taskId: taskId ?? null, properties: { shortcut } });
  }, [shortcut, taskId]);
  return (
    <>
      <PillAction
        icon="book"
        variant="light"
        className={className}
        testId="shortcut-practice"
        onClick={() => {
          track("shortcut_opened", { taskId: taskId ?? null, properties: { shortcut } });
          setOpen(true);
        }}
      >
        Mashq qilish
      </PillAction>
      {open && <ShortcutSheet practiceStep={`shortcut:${shortcut}`} onClose={() => setOpen(false)} />}
    </>
  );
}
