import { redirect } from "next/navigation";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";

/*
 * The old single lessons (v1) are no longer offered: an old link (a bookmark, a result opened before) lands on Darslar.
 */
export default async function OldLessonPage(props: PageProps<"/lessons/[lessonId]">) {
  redirect(mockLink("/lessons", isMockQuery(await props.searchParams)));
}
