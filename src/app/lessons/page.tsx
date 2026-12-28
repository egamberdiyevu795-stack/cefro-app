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
import { accessLimitsOn, accessSummary, dayPlanInMock, dayPlanOn } from "@/server/access/access-store";
import { lessonAccessFor } from "@/server/access/plan";
import { DayPlanCourse } from "@/features/lesson-flow/DayPlanCourse";
import { demoDayPlanProgress } from "@/features/lesson-flow/day-plan";

export const metadata: Metadata = { title: "Darslar" };

/*
 * The Darslar tab: the speaking course part by part (features/lessons/SpeakingCourse). Part 1 opens its two lessons maps
 * (/learn?part=1.1 and /learn?part=1.2), Part 2 its own (/learn) and Part 3 (/learn/part-3), each with the student's progress; only the introduction is "Tez kunda".
 *
 * Above it: the 10 free days left, the plan's end date, or "ended" (domain/plan.ts), and the free mock once every lesson of a
 * part is finished (features/pricing/PlanBanner).
 *
 * `?mock=1` (mock mode): the same page, every link keeps ?mock=1, nothing read on the server. To see the banner states:
 * `&holat=trial|plan|locked` and `&sovga=1` (the free mock); `&reja=1` / `&reja=0` turn the daily plan on or off.
 *
 * With the daily plan on (Admin → New users, 27 Dec), the course is features/lesson-flow/DayPlanCourse instead.
 */
export default async function LessonsPage(props: PageProps<"/lessons">) {
  const query = await props.searchParams;
  const mock = isMockQuery(query);
  let owner = "demo";
  let server: LessonProgress | undefined;
  let banner: PlanBannerState = { kind: "none" };
  let freeMock = false;
  // The daily plan (Admin → New users; 27 Dec). Mock mode: `&reja=1` / `&reja=0` (dayPlanInMock).
  let dayPlan = true;
  if (mock) {
    const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
    const holat = one(query.holat);
    if (holat === "trial") banner = { kind: "trial", daysLeft: 7 };
    if (holat === "plan") banner = { kind: "plan", until: { day: 10, month: 1 } };
    if (holat === "locked") banner = { kind: "locked" };
    freeMock = one(query.sovga) === "1";
    dayPlan = dayPlanInMock(query.reja);
    // `reja=1`: a sample student on day 2, so a shared link shows the plan with progress.
    if (one(query.reja) === "1") server = demoDayPlanProgress(new Date().getTime());
  } else {
    await connection();
    assertServerConfigured();
    const userId = await findCurrentUserId();
    owner = userId ?? "anon";
    if (userId) server = await readLessonProgress(userId);
    dayPlan = await dayPlanOn();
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
      {dayPlan ? (
        <DayPlanCourse owner={owner} demo={mock} server={server} />
      ) : (
        <SpeakingCourse introHref={mockLink("/learn/speaking-intro", mock)} part1Href={mockLink("/learn?part=1", mock)} part2Href={mockLink("/learn", mock)} part3Href={mockLink("/learn/part-3", mock)} owner={owner} demo={mock} server={server} />
      )}
    </AppShell>
  );
}
