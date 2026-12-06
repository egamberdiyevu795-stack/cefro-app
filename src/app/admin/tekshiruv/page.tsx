import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LESSON_FLOWS } from "@/content/lesson-flow";
import { FEATURE_FLAGS } from "@/config/features";
import { REVIEW_COPY } from "@/features/review/copy";
import { ReviewList } from "@/features/review/ReviewList";
import type { ReviewPart } from "@/features/review/types";
import { AppShell } from "@/features/shell/AppShell";
import { isMockQuery } from "@/features/demo/demo-mode";
import { demoReviewRecords } from "@/server/demo/demo-review";
import { findAdmin } from "@/server/access/admin";
import { assertServerConfigured } from "@/server/config/boot-check";
import { loadReviewRecords } from "@/server/review/load";

export const metadata: Metadata = { title: "Tekshiruv", robots: { index: false, follow: false } };

/*
 * "Tekshiruv" (Umid, 6 Dec; replaces the planned Tahlil page): every stored full mock, part by part, with the caps, what
 * the app would show the student, and two taps for the owner's verdict. OWNER only: anyone else gets the not-found page.
 * The anonymous student id is all that is shown; the stored result stays on the server (only the export carries it).
 */
export default async function TekshiruvPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  // Mock mode (?mock=1): the demo mock's parts, so the page can be looked at with no database and no admin account.
  const demo = isMockQuery(await searchParams);
  if (!demo) {
    assertServerConfigured();
    const admin = await findAdmin();
    if (!admin || admin.role !== "owner") notFound();
  }
  const records = demo ? await demoReviewRecords() : await loadReviewRecords();
  const parts: ReviewPart[] = records.map((record) => {
    const part: Partial<typeof record> = { ...record };
    delete part.stored; // the stored result never goes to the browser
    return part as ReviewPart;
  });
  const lessons = LESSON_FLOWS.filter((f) => f.title).map((f) => ({ step: f.step, title: f.title as string }));
  return (
    <AppShell flags={FEATURE_FLAGS} account={demo ? "mock" : "real"} back={false} activeHref="/profile">
      <h1 className="mb-4 text-title font-medium tracking-[-0.01em] text-fg">{REVIEW_COPY.title}</h1>
      <ReviewList parts={parts} lessons={lessons} demo={demo} />
    </AppShell>
  );
}
