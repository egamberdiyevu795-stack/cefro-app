import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DemoLabel } from "@/components/ds";
import { SPEAKING_INTRO_STEP } from "@/content/lesson-flow/speaking-intro";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";
import { EntryFrame, EntryHeading } from "@/features/entry/EntryFrame";
import { StartQuestion } from "@/features/entry/StartQuestion";
import { START } from "@/features/entry/start";
import { isSignedIn } from "@/server/identity/current-user";

export const metadata: Metadata = { title: START.question, robots: { index: false } };

/**
 * Between "Bepul boshlash" and the first lesson (Umid, 29 Dec: no professional learning site drops a visitor straight into a
 * lesson; claude/cta-tahlili-2026-12-29.md in the project). One question, five answers, each opens "Speakingga tanishtiruv".
 * Someone already signed in goes Home.
 */
export default async function Page(props: PageProps<"/start">) {
  const mock = isMockQuery(await props.searchParams);
  if (!mock && (await isSignedIn())) redirect("/dashboard");
  return (
    <EntryFrame mock={mock} back={{ href: mockLink("/", mock), label: "Orqaga" }}>
      {mock && <DemoLabel variant="entry" className="w-fit bg-card" />}
      <EntryHeading>{START.question}</EntryHeading>
      <StartQuestion lessonHref={mockLink(`/learn/${SPEAKING_INTRO_STEP}`, mock)} />
    </EntryFrame>
  );
}
