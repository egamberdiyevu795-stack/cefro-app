import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { FEATURE_FLAGS, allFlags, type FeatureFlags } from "@/config/features";
import { isMockQuery } from "@/features/demo/demo-mode";
import { MockResult } from "@/features/mock-result/MockResult";
import type { MockResultSource } from "@/features/mock-result/part-source";
import { retryNoteFor } from "@/server/access/access-store";
import { AppShell } from "@/features/shell/AppShell";
import { FeedbackCard } from "@/features/growth/FeedbackCard";
import { FeedbackLink } from "@/features/growth/FeedbackLink";
import { hasGivenFeedback } from "@/server/growth/feedback";
import { assertServerConfigured } from "@/server/config/boot-check";
import { demoMockOptions, demoMockResult, DEMO_MOCK_ID } from "@/server/demo/demo-mock";
import { HttpError } from "@/server/errors";
import { findCurrentUserId } from "@/server/identity/current-user";
import { explainV2For, quickWinsFor } from "@/server/explain/flag";
import { VoiceChatCard } from "@/features/voice-chat/VoiceChatCard";
import { canTalkToCefro } from "@/server/voice-chat/access";
import { getMockResult } from "@/server/sessions/mock-result";

export const metadata: Metadata = { title: "Mock natijasi" };

async function ownMockResult(userId: string, id: string): Promise<MockResultSource | null> {
  try {
    return await getMockResult(userId, id);
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) return null;
    throw error; // e.g. the database is unreachable: the error screen, not "not found"
  }
}

/*
 * The mock result (docs/v1-plan.md, step 4): the speaking-only estimate with its line, one row per part (each fills in as it is
 * scored), and the biggest fix across the mock. Owner only: a missing, malformed or someone else's mock is a 404, the same
 * answer as the API. A mock still in progress goes back to the runner; one that ran out of its 24 hours says "Tugallanmagan"
 * and keeps its parts' results.
 *
 *   ?mock=1   a demo mock result with demo answers (server/demo/demo-mock.ts): no account, no database, no API call. Only
 *             `/practice/mock/demo?mock=1`; any other id is a 404 in mock mode too. `&state=scoring|unfinished|pending`
 *             and `&teacher=1` show the other states.
 */
export default async function MockResultPage(props: PageProps<"/practice/mock/[sessionId]">) {
  const { sessionId } = await props.params;
  const query = await props.searchParams;

  if (isMockQuery(query)) {
    if (sessionId !== DEMO_MOCK_ID) notFound();
    const flags: FeatureFlags = query.flags === "off" ? allFlags(false) : FEATURE_FLAGS;
    return (
      <AppShell flags={flags} account="mock" back={{ href: "/practice?mock=1", label: "Mashq" }}>
        <MockResult initial={await demoMockResult(demoMockOptions(query))} demo explain quickWins practiceHref="/practice?mock=1" pricingHref="/pricing?manba=mock-natija&mock=1" />
      </AppShell>
    );
  }

  await connection();
  assertServerConfigured();
  const userId = await findCurrentUserId();
  const result = userId ? await ownMockResult(userId, sessionId) : null;
  if (!result) notFound();
  if (result.status === "in_progress") redirect("/practice/mock");
  // Growth: one feedback question after a full mock result, once per account; "Fikr bildirish" always.
  const askFeedback = !(await hasGivenFeedback(userId!, "full_mock"));
  const after = (
    <>
      {askFeedback && <FeedbackCard kind="full_mock" />}
      <FeedbackLink />
    </>
  );
  return (
    <AppShell flags={FEATURE_FLAGS} account="real" back={{ href: "/practice", label: "Mashq" }}>
      <MockResult initial={result} explain={await explainV2For()} quickWins={await quickWinsFor()} practiceHref="/practice" pricingHref="/pricing?manba=mock-natija" retryNote={await retryNoteFor(userId!)} after={after} coach={(await canTalkToCefro(userId)) ? <VoiceChatCard mockId={result.id} /> : null} />
    </AppShell>
  );
}
