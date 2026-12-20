/**
 * Which finished lessons show the invite (owner, 12 Dec): the moment a student is happiest with CEFRO is the end of a lesson,
 * but asking after every lesson wears it out. So: lesson 2 and lesson 4 of every part, and the part's last lesson. Steps with a
 * letter ("part-2-lesson-3a"; Part 1.1's lesson 4 counts at the end of its second half) or a name ("part-2-lesson-bridge") never do; the intro never does.
 */
const NUMBERED = /^(part-[\d-]+?)-lesson-(\d+)$/;

export function invitesAfter(step: string, allSteps: readonly string[]): boolean {
  if (step === "part-1-1-lesson-4b") return true;
  const match = NUMBERED.exec(step);
  if (!match) return false;
  const [, part, n] = match;
  const number = Number(n);
  if (number === 2 || number === 4) return true;
  const last = Math.max(
    ...allSteps.map((s) => NUMBERED.exec(s)).filter((m): m is RegExpExecArray => m !== null && m[1] === part).map((m) => Number(m[2])),
  );
  return number === last;
}
