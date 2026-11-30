import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The environment's switch (set in Vercel, no deploy of code needed): every scoring is refused.
vi.hoisted(() => {
  process.env.AI_KILL_SWITCH = "on";
});

import { openDatabase, setDbForTesting } from "@/server/db/client";
import { users } from "@/server/db/schema";
import { assertAiAvailable, killSwitchOn } from "./ai-cost";

beforeEach(async () => {
  const db = await openDatabase(":memory:");
  setDbForTesting(db);
  await db.insert(users).values({ id: "u" }).run();
});
afterEach(() => setDbForTesting(undefined));

describe("AI_KILL_SWITCH=on", () => {
  it("refuses every new scoring with the polite Uzbek message", async () => {
    expect(await killSwitchOn()).toBe(true);
    await expect(assertAiAvailable()).rejects.toMatchObject({ status: 503, code: "ai_paused", publicMessage: expect.stringContaining("vaqtincha to’xtatilgan") });
  });
});
