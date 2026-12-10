/**
 * The dashboard's fixed content: navigation, the first visit's wording, and the
 * mocked account the design prototypes show. Everything about the student (level, skills, bands, biggest fix,
 * practise next, attempts, exam date) is real now: see progress.ts.
 */
import type { NavItem } from "@/components/ds";
import type { FeatureFlag, FeatureFlags } from "@/config/features";
import { mockLink } from "@/features/demo/demo-mode";

/** Navigation: every item is a real link. Items with a `flag` are shown only when the flag is on (History). */
export const NAV_ITEMS: ReadonlyArray<NavItem & { flag?: FeatureFlag }> = [
  { href: "/dashboard", label: "Bosh sahifa", icon: "dashboard" },
  { href: "/practice", label: "Mashq", icon: "mic" },
  { href: "/lessons", label: "Darslar", icon: "book" },
  { href: "/history", label: "Tarix", icon: "clock", flag: "history" },
];
// The fifth tab, Account, is `AccountTab` (always shown, whatever the flags): it also says whether the browser is signed in.

export function navItemsFor(flags: FeatureFlags, mock = false): NavItem[] {
  return NAV_ITEMS.flatMap(({ flag, ...item }) => {
    // Mock mode: every link keeps ?mock=1.
    const shown = { ...item, href: mockLink(item.href, mock) };
    return flag === undefined || flags[flag] ? [shown] : [];
  });
}

/** The demo account of the Account page in mock mode (mock mode calls no API). */
export const ACCOUNT = { name: "O’quvchi", email: "student@example.com" };

/** First visit: what the welcome card says. "Birinchi mashqingizni boshlang" goes to the recommended part (Part 2). */
export const FIRST_VISIT = {
  welcome: "CEFRO’ga xush kelibsiz",
  title: "Darajangizni aniqlang",
  text: "Bitta qisqa speaking topshirig’iga javob bering. Har bir ko’nikma bo’yicha darajangizni va avval tuzatish kerak bo’lgan bitta narsani ko’rasiz.",
  minutes: 3,
  href: "/practice/speaking/b2-part2-advice-from-someone",
};

/**
 * The same card for a student whose free scoring is the one free full mock (owner, 9 Dec: one free mock, no free daily
 * practice): the button opens the mock instead of a practice answer that would only show "Balans yetarli emas".
 * `text` and `button` approved by Umid 9 Dec.
 */
export const FIRST_VISIT_FREE_MOCK = {
  text: "Bepul mock imtihoningiz: barcha 4 qism, taxminan 15 daqiqa, haqiqiy imtihondagidek. Har bir qism bo‘yicha darajangizni va avval tuzatish kerak bo‘lgan bitta narsani ko‘rasiz.",
  button: "Bepul mockni boshlash",
  minutes: 15,
  href: "/practice/mock",
};

/**
 * The same card for a new student with no free scoring at all (owner, 10 Dec: no free mock, no free daily answer): the
 * button opens the first free lesson (Part 1.2, which uses no AI) instead of a practice page that would only show
 * "Balans yetarli emas". DRAFT (Claude, 10 Dec), waiting for Umid's approval: `title`, `text`, `button`.
 */
export const FIRST_VISIT_LESSONS = {
  title: "Darslardan boshlang",
  text: "Darslar bepul. Part 1.2 dan boshlang: kuchli javob tuzishni qadamma-qadam o‘rganasiz.",
  button: "Birinchi darsni boshlash",
  href: "/learn/part-1-2-lesson-0",
};

/** The time next to the button, in Uzbek (approved by Umid 9 Dec; it was "About N min"). The free-mock card shows 15. */
export const minutesLabel = (minutes: number) => `Taxminan ${minutes} daqiqa`;

/** The same card for a student who has attempts but none scored yet (still scoring, failed, too short). */
export const NOT_SCORED_YET = {
  welcome: "Xush kelibsiz",
  title: "Darajangizni aniqlang",
  text: "Javobingiz baholangach, darajangiz va ko’nikmalaringiz shu yerda chiqadi. Hozirgacha urinishlaringiz “Oxirgi urinishlar”da.",
};

/** Future actions in each attempt's row menu (flag `attemptMenu`). */
export const ATTEMPT_MENU_ITEMS = ["O’chirish", "Noto’g’ri baho haqida xabar berish"] as const;
