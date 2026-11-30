import { redirect } from "next/navigation";
import { isMockQuery, mockLink } from "@/features/demo/demo-mode";

/* The first Part 2 course page is replaced by the Part 2 lessons map (/learn). */
export default async function OldPart2LessonsPage(props: PageProps<"/lessons/part2">) {
  redirect(mockLink("/learn", isMockQuery(await props.searchParams)));
}
