import type { Metadata } from "next";
import { connection } from "next/server";
import { FEATURE_FLAGS } from "@/config/features";
import type { LessonProgress } from "@/domain/lessons/progress";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";
import { SpeakingCourse } from "@/features/lessons/SpeakingCourse";
import { AppShell } from "@/features/shell/AppShell";
import { assertServerConfigured } from "@/server/config/boot-check";
import { findCurrentUserId } from "@/server/identity/current-user";
import { readLessonProgress } from "@/server/lesson-flow/lesson-progress";
import { PlanBanner, type PlanBannerState } from "@/features/pricing/PlanBanner";
import { tashkentDay } from "@/domain/pricing/offer";
import { accessLimitsOn, accessSummary } from "@/server/access/access-store";
import { lessonAccessFor } from "@/server/access/plan";

export const metadata: Metadata = { title: "Darslar" };

/*
 * The Darslar tab: the speaking course part by part (features/lessons/SpeakingCourse). Part 1 opens its two lessons maps
 * (/learn?part=1.1 and /learn?part=1.2), Part 2 its own (/learn) and Part 3 (/learn/part-3), each with the student's progress; only the introduction is "Tez kunda".
 *
 * Above it: the 10 free days left, the plan's end date, or "ended" (domain/plan.ts), and the free mock once every lesson of a
 * part is finished (features/pricing/PlanBanner).
 *
 * `?mock=1` (mock mode): the same page, every link keeps ?mock=1, nothing read on the server. To see the banner states:
 * `&holat=trial|plan|locked` and `&sovga=1` (the free mock).
 */
export default async function LessonsPage(props: PageProps<"/lessons">) {
  const query = await props.searchParams;
  const mock = isMockQuery(query);
  let owner = "demo";
  let server: LessonProgress | undefined;
  let banner: PlanBannerState = { kind: "none" };
  let freeMock = false;
  if (mock) {
    const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
    const holat = one(query.holat);
    if (holat === "trial") banner = { kind: "trial", daysLeft: 7 };
    if (holat === "plan") banner = { kind: "plan", until: { day: 10, month: 1 } };
    if (holat === "locked") banner = { kind: "locked" };
    freeMock = one(query.sovga) === "1";
  } else {
    await connection();
    assertServerConfigured();
    const userId = await findCurrentUserId();
    owner = userId ?? "anon";
    if (userId) server = await readLessonProgress(userId);
    const access = await lessonAccessFor(userId);
    if (access.kind === "trial") banner = { kind: "trial", daysLeft: access.daysLeft };
    if (access.kind === "plan") banner = { kind: "plan", until: tashkentDay(access.until) };
    if (access.kind === "locked") banner = { kind: "locked" };
    if (userId && accessLimitsOn()) {
      const summary = await accessSummary(userId);
      freeMock = summary.earnedMocks > 0 && summary.mocksLeft !== 0 && summary.mocksStarted === 0;
    }
  }
  return (
    <AppShell flags={FEATURE_FLAGS} account={mock ? "mock" : "real"} back={false} activeHref="/lessons">
      <PlanBanner state={banner} freeMock={freeMock} pricingHref={mockLink("/pricing?manba=darslar-banner", mock)} mockHref={mockLink("/practice/mock", mock)} />
      <SpeakingCourse introHref={mockLink("/learn/speaking-intro", mock)} part1Href={mockLink("/learn?part=1", mock)} part2Href={mockLink("/learn", mock)} part3Href={mockLink("/learn/part-3", mock)} owner={owner} demo={mock} server={server} />
    </AppShell>
  );
}
