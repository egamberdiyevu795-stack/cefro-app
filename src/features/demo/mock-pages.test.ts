import { renderToStaticMarkup } from "react-dom/server";
import { RECORDING_LOCKED_MESSAGE } from "@/domain/consent";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_CHANGES_TEXT, DEMO_DATA_TEXT, DEMO_ENTRY_TEXT, DEMO_MODE_TEXT, DEMO_RESULT_TEXT } from "@/components/ds";

/*
 * Mock mode (`?mock=1`) on a server configured like a Vercel Preview with no variables: every mock page renders, with
 * its demo label and only mock-mode links, while anything that could reach the database, the caller's cookies or
 * their identity throws (and is counted). The real pages keep refusing.
 */

const { touched, forbidden } = vi.hoisted(() => {
  const touched = { db: 0, cookies: 0, identity: 0, mockHeader: false };
  const forbidden = (what: "db" | "cookies" | "identity") => () => {
    touched[what] += 1;
    throw new Error(`mock mode touched ${what}`);
  };
  return { touched, forbidden };
});

vi.mock("next/headers", () => ({
  cookies: forbidden("cookies"),
  // Only the (entry) layout reads a header: whether the proxy marked the request as mock mode.
  headers: async () => new Headers(touched.mockHeader ? { "x-cefro-mock": "1" } : {}),
}));
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<object>()), connection: async () => undefined }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useRouter: () => ({ push: () => {}, replace: () => {}, refresh: () => {}, prefetch: () => {} }),
  usePathname: () => "/",
}));
vi.mock("@/server/db/client", () => ({ getDb: forbidden("db"), openDatabase: forbidden("db"), createDatabase: forbidden("db") }));
vi.mock("@/server/identity/current-user", () => ({ findCurrentUserId: forbidden("identity"), getCurrentUserId: forbidden("identity"), isSignedIn: forbidden("identity") }));
vi.mock("@/server/account/account-store", () => ({ readAccount: forbidden("db"), saveName: forbidden("db") }));

import EntryLayout from "@/app/(entry)/layout";
import LoginPage from "@/app/(entry)/login/page";
import HomePage from "@/app/(entry)/landing/page";
import RegisterPage from "@/app/(entry)/register/page";
import TaskListPage from "@/app/practice/page";
import DashboardPage from "@/app/dashboard/page";
import HistoryPage from "@/app/history/page";
import LessonPage from "@/app/lessons/[lessonId]/page";
import LessonsPage from "@/app/lessons/page";
import OldPart2Page from "@/app/lessons/part2/page";
import PracticePage from "@/app/practice/speaking/[taskId]/page";
import ResultPage from "@/app/result/page";
import ProfilePage from "@/app/profile/page";
import SettingsPage from "@/app/settings/page";

type Query = Record<string, string | undefined>;
const props = (query: Query, params: Record<string, string> = {}) =>
  ({ params: Promise.resolve(params), searchParams: Promise.resolve(query) }) as never;
const html = async (element: Promise<unknown> | unknown) => renderToStaticMarkup((await element) as React.ReactElement);

/** Every internal link on the page (href="/…"). */
const internalLinks = (markup: string) => [...markup.matchAll(/href="(\/[^"]*)"/g)].map((m) => m[1].replaceAll("&amp;", "&"));
/** Black buttons and links (not the goal bar's black check square, a glyph). */
const BLACK = /<(a|button)\b[^>]*class="[^"]*\bbg-primary text-on-primary\b/g;
/** Only what is inside <main>. */
const mainOf = (markup: string) => markup.slice(markup.indexOf('<main id="main"'), markup.indexOf("</main>"));
/** As the markup has it (React escapes the apostrophe). */
const escaped = (text: string) => text.replaceAll("'", "&#x27;").replaceAll('"', "&quot;");
const SMALL = /text-\[(\d|10)(\.\d+)?px\]|text-xs\b/;

function expectMockLinksOnly(markup: string) {
  const links = internalLinks(markup).filter((href) => !href.startsWith("/_next/") && !href.startsWith("/tasks/"));
  expect(links.length).toBeGreaterThan(0);
  for (const href of links) expect(new URL(href, "http://x").searchParams.get("mock"), href).toBe("1");
}

beforeEach(() => {
  touched.db = touched.cookies = touched.identity = 0;
  touched.mockHeader = false;
  // A Vercel Preview with no variables: production, on Vercel, nothing configured.
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "preview");
  for (const name of ["TRANSCRIPTION_PROVIDER", "EVALUATION_PROVIDER", "GEMINI_API_KEY", "AUTH_SECRET", "TURSO_DATABASE_URL", "TURSO_AUTH_TOKEN"]) vi.stubEnv(name, "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  // Nothing in mock mode may have reached the database, the cookies or the caller's identity.
  expect(touched).toMatchObject({ db: 0, cookies: 0, identity: 0 });
});

describe("mock pages on a Preview with no configuration", () => {
  it("task list (/practice): the app frame, demo label, every part opens its own screen, whose tasks open in mock mode; one black button each", async () => {
    const markup = await html(TaskListPage(props({ mock: "1" })));
    expect(markup).toContain(escaped(DEMO_MODE_TEXT));
    expect(markup).toContain('href="/practice?part=2&amp;mock=1"');
    const part = await html(TaskListPage(props({ mock: "1", part: "2" })));
    expect(part).toContain('href="/practice/speaking/b2-part2-advice-from-someone?mock=1"');
    expect(mainOf(part).match(BLACK)).toHaveLength(1); // "Tasodifiy mavzu"
    expect(part).not.toMatch(SMALL);
    expectMockLinksOnly(part);
    expect(markup).toContain('aria-label="Asosiy"'); // the five tabs
    expect(markup).toMatch(/<a [^>]*href="\/practice\?mock=1"[^>]*aria-current="page"|<a [^>]*aria-current="page"[^>]*href="\/practice\?mock=1"/);
    expect(markup.match(BLACK) ?? []).toHaveLength(1); // the "To’liq mock imtihon" card is the page's one black button; choosing a single task is not
    expect(markup).not.toMatch(SMALL);
    expectMockLinksOnly(markup);
  });

  it("signed-out home (/?mock=1): nobody is looked up, one black button, Namuna natijani ko’rish opens a demo result", async () => {
    touched.mockHeader = true;
    const markup = await html(EntryLayout({ children: await HomePage(props({ mock: "1" })) }));
    expect(mainOf(markup).match(BLACK)).toHaveLength(1);
    expect(markup).toContain('href="/result?demo=demo-5&amp;mock=1"');
    expect(markup).toContain('href="/start?mock=1"');
    expect(markup).toContain('href="/login?mock=1"');
    expect(markup).not.toMatch(SMALL);
    expect(markup).not.toContain('aria-label="Asosiy"'); // no navigation tabs signed out
    expectMockLinksOnly(markup);
  });

  it.each([
    ["sign in", LoginPage, "Kirish"],
    ["Hisob ochish", RegisterPage, "Hisob ochish"],
  ] as const)("%s (?mock=1): the form, the demo label, one black button, mock links only", async (_name, Page, submit) => {
    touched.mockHeader = true;
    const markup = await html(EntryLayout({ children: await Page(props({ mock: "1" })) }));
    expect(markup).toContain(DEMO_ENTRY_TEXT);
    expect(markup).toMatch(new RegExp(`<button[^>]*type="submit"[^>]*>${submit}</button>`));
    expect(mainOf(markup).match(BLACK)).toHaveLength(1);
    expect(markup).not.toMatch(SMALL);
    expectMockLinksOnly(markup);
  });

  it("dashboard: the demo student (levels, retry goal or next task, exam countdown), demo label, one black button", async () => {
    const markup = await html(DashboardPage(props({ mock: "1" })));
    expect(markup).toContain(DEMO_DATA_TEXT);
    expect(markup).toContain('data-testid="exam-countdown"');
    expect(markup).toContain("Oxirgi urinishlar");
    expect(markup).not.toContain("Asosiy tuzatish"); // Umid, 29 Dec
    expect(mainOf(markup).match(BLACK)).toHaveLength(1);
    expect(markup).not.toMatch(SMALL);
    expectMockLinksOnly(markup);
  });

  it("History: the demo attempts, a retry, the filter and the chart; demo label; every link in mock mode", async () => {
    for (const query of [{ mock: "1" }, { mock: "1", part: "2" }]) {
      const markup = await html(HistoryPage(props(query)));
      expect(markup).toContain(DEMO_DATA_TEXT);
      expect(markup).toContain("Qayta urinish");
      expect(markup).toContain("Ball o’zgarishi");
      expect(mainOf(markup)).not.toMatch(BLACK);
      expect(markup).not.toMatch(SMALL);
      expectMockLinksOnly(markup);
    }
  });

  it("a demo result shows its own task", async () => {
    const tradition = await html(ResultPage(props({ mock: "1", demo: "demo-6" })));
    expect(tradition).toContain("A tradition");
    expect(tradition).toContain("Maqsadga erishildi");
    expect(tradition).not.toContain("Advice from someone");
    const team = await html(ResultPage(props({ mock: "1", demo: "demo-3" })));
    expect(team).toContain("Working in a team");
    await expect(ResultPage(props({ mock: "1", demo: "nope" }))).rejects.toThrow(); // not found
  });

  it("practice brief (first try and retry): demo label, one black button, mock links", async () => {
    for (const [taskId, query] of [
      ["b2-part2-happy-day", { mock: "1" }],
      ["b2-part2-happy-day", { mock: "1", retry: "A2-b1-all-three", run: "1" }],
      ["b2-part2-a-tradition", { mock: "1", retry: "demo-5" }],
    ] as const) {
      const markup = await html(PracticePage(props(query, { taskId })));
      if (query.retry === "demo-5") {
        // The demo result's goal, for this task's own question 3.
        expect(markup).toContain('data-testid="goal-card"');
        expect(markup).toContain(escaped('3-savolga javob bering: "Should young people keep old traditions in the modern world? Why?"'));
      }
      expect(markup).toContain(escaped(DEMO_MODE_TEXT));
      expect(mainOf(markup).match(BLACK)).toHaveLength(1);
      expectMockLinksOnly(markup);
    }
  });

  it.each(["waiting", "withdrawn", "guest"] as const)("practice brief, locked preview (?consent=%s): the kind lock, no recording controls, one black button", async (lock) => {
    const markup = await html(PracticePage(props({ mock: "1", consent: lock }, { taskId: "b2-part2-happy-day" })));
    expect(markup).toContain(`data-lock="${lock}"`);
    expect(markup).toContain(escaped(RECORDING_LOCKED_MESSAGE[lock]));
    if (lock === "waiting") expect(markup).toContain("Ota-onangiz yoki vasiyingizdan tasdiqlashini so’rang, keyin yozib olishni ochamiz.");
    expect(markup).not.toContain("Tayyorlanishni boshlash");
    expect(markup).not.toContain("Mikrofonni tekshirish");
    expect(markup).toContain("3 ta savolingiz boshlaganingizda chiqadi"); // as in the exam: the questions come with the start
    expect(mainOf(markup).match(BLACK)).toHaveLength(1);
    expect(markup).not.toMatch(SMALL);
    expectMockLinksOnly(markup);
  });

  it("practice brief in mock mode is never locked without ?consent= (CONSENT_REQUIRED does not apply to mock mode)", async () => {
    vi.stubEnv("CONSENT_REQUIRED", "true");
    const markup = await html(PracticePage(props({ mock: "1", consent: "nonsense" }, { taskId: "b2-part2-happy-day" })));
    expect(markup).toContain("Tayyorlanishni boshlash");
    expect(markup).not.toContain('data-testid="recording-locked"');
  });

  it("result (scored, retry, scoring): demo result label, mock links", async () => {
    for (const query of [
      { mock: "1" },
      { mock: "1", state: "retry" },
      { mock: "1", state: "scoring", next: "1" },
      { mock: "1", demo: "demo-1" },
      { mock: "1", demo: "demo-6" },
      { mock: "1", demo: "demo-3" },
      { mock: "1", demo: "answer.b2-part2-happy-day", state: "scoring", next: "1" },
    ]) {
      const markup = await html(ResultPage(props(query)));
      expect(markup).toContain(DEMO_RESULT_TEXT);
      expectMockLinksOnly(markup);
    }
  });

  it("a bare /result or a demo key without mock mode is not found: never the saved demo results", async () => {
    for (const query of [{}, { anchor: "A2-b1-all-three" }, { state: "retry" }, { mock: "0" }, { demo: "demo-1" }, { demo: "demo-5", mock: "0" }]) {
      await expect(ResultPage(props(query)), JSON.stringify(query)).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404/);
    }
  });
});

describe("one black control per screen, the navigation included (grey active tab)", () => {
  it.each([
    ["dashboard", () => DashboardPage(props({ mock: "1" }))],
    ["practice", () => PracticePage(props({ mock: "1" }, { taskId: "b2-part2-a-tradition" }))],
    ["result", () => ResultPage(props({ mock: "1", demo: "demo-5" }))],
    ["history", () => HistoryPage(props({ mock: "1" }))],
    ["lessons", () => LessonsPage(props({ mock: "1" }))],
    ["profile", () => ProfilePage(props({ mock: "1" }))],
  ] as const)("%s: at most one black control on the whole page; the current tab is grey", async (_name, page) => {
    const markup = await html(page());
    expect((markup.match(BLACK) ?? []).length).toBeLessThanOrEqual(1);
    expect(markup).not.toMatch(/aria-current="page"[^>]*bg-primary|bg-primary[^"]*"[^>]*aria-current="page"/);
  });
});

describe("links that used to open the task list at / now open /practice, keeping ?mock=1", () => {
  it.each([
    ["dashboard", () => DashboardPage(props({ mock: "1" }))],
    ["history", () => HistoryPage(props({ mock: "1" }))],
    ["practice brief", () => PracticePage(props({ mock: "1" }, { taskId: "b2-part2-a-tradition" }))],
    ["demo result (Shu maqsad bilan qayta urinish)", () => ResultPage(props({ mock: "1", demo: "demo-5" }))],
    ["saved-runs result", () => ResultPage(props({ mock: "1" }))],
    ["Account page (Go to Part 2)", () => ProfilePage(props({ mock: "1" }))],
  ] as const)("%s: no link to /, the task list is /practice with ?mock=1", async (_name, page) => {
    const markup = await html(page());
    const links = internalLinks(markup).map((href) => new URL(href, "http://x"));
    expect(links.filter((url) => url.pathname === "/").map((url) => url.href)).toEqual([]);
    const taskList = links.filter((url) => url.pathname === "/practice");
    expect(taskList.length).toBeGreaterThan(0); // at least the Practice tab
    for (const url of taskList) expect(url.searchParams.get("mock"), url.href).toBe("1");
    expectMockLinksOnly(markup);
  });

  it("the Account page holds no practice button: Account is settings, so the level is information only", async () => {
    const markup = await html(ProfilePage(props({ mock: "1" })));
    expect(markup).not.toContain("Practise Part 2");
    expect(markup).not.toContain("Go to Part 2");
  });
});

describe("Account page (/profile) in mock mode", () => {
  it("the demo student, sections in order: account (name, email, level, exam date, lessons, member since, attempts), password, then sign out, delete last", async () => {
    const markup = await html(ProfilePage(props({ mock: "1" })));
    expect(markup).toContain(DEMO_CHANGES_TEXT);
    expect(markup).toMatch(/data-testid="profile-name"[^>]*>O’quvchi</);
    expect(markup).toMatch(/data-testid="profile-email"[^>]*>student@example.com</);
    expect(markup).toContain('data-testid="exam-countdown"');
    expect(markup).toMatch(/data-testid="profile-member-since"[^>]*>A’zo bo’lgan sana: \d\d\.\d\d\.\d\d</);
    expect(markup).toMatch(/data-testid="profile-attempts"[^>]*>6 ta mashq urinishi</);
    // The demo student's latest scored Part 2 answer is the "A tradition" retry: a real level, not "Hali daraja yo’q".
    expect(markup).toMatch(/data-testid="profile-level"[^>]*>(Below B1|B1|B2|Above B2)</);
    const order = ['data-testid="profile-name"', 'data-testid="profile-email"', 'data-testid="profile-level"', 'data-testid="exam-countdown"', 'data-testid="profile-lessons"',
      'data-testid="profile-member-since"', 'data-testid="profile-attempts"', 'data-testid="user-code"', ">Parolni o’zgartirish<", ">Chiqish<", ">Hisobimni o’chirish<"].map((needle) => mainOf(markup).indexOf(needle));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(mainOf(markup).match(BLACK)).toBeNull(); // Account is settings: no black button at all
    expect(markup).not.toMatch(SMALL);
    expect(markup).not.toMatch(/Tez kunda|Target level|Change email|Language|Notifications|Test your microphone/i);
    expectMockLinksOnly(markup);
  });

  it("a Telegram account (&telegram=1): its @username instead of an email, no password form, delete still there", async () => {
    const markup = mainOf(await html(ProfilePage(props({ mock: "1", telegram: "1" }))));
    expect(markup).toMatch(/data-testid="profile-telegram"[^>]*>@aziza_k</);
    expect(markup).not.toContain('data-testid="profile-email"');
    expect(markup).not.toContain("Hozirgi parol");
    expect(markup).toContain(">Hisobimni o’chirish<");
  });

  it("pilot consent preview (&consent=): the read-only Yozib olishga rozilik section after the account; none without it", async () => {
    expect(await html(ProfilePage(props({ mock: "1" })))).not.toContain('data-testid="consent-status"');
    for (const [preview, title] of [["waiting", "Rozilik kutilmoqda"], ["granted", "da qayd etildi"], ["withdrawn", "da bekor qilindi"]] as const) {
      const markup = mainOf(await html(ProfilePage(props({ mock: "1", consent: preview }))));
      expect(markup).toContain(`data-status="${preview}"`);
      expect(markup).toContain(title);
      expect(markup).toContain("Yozuvlar baholangandan 30 kun keyin o’chiriladi.");
      expect(markup.indexOf('data-testid="consent-status"')).toBeGreaterThan(markup.indexOf('data-testid="profile-attempts"'));
      expect(markup.indexOf('data-testid="consent-status"')).toBeLessThan(markup.indexOf(">Chiqish<"));
      expect(markup.match(BLACK)).toBeNull(); // Account is settings: no black button at all
      expect(markup).not.toMatch(SMALL);
    }
  });

  it("forms post to the page itself and every submit starts disabled (until the page is ready)", async () => {
    const markup = await html(ProfilePage(props({ mock: "1" })));
    const forms = [...markup.matchAll(/<form\b[^>]*>/g)].map((m) => m[0]);
    expect(forms.length).toBeGreaterThan(0);
    for (const form of forms) {
      expect(form).toMatch(/\bmethod="post"/);
      expect(form).not.toMatch(/\baction=/);
    }
    const submits = [...markup.matchAll(/<button\b[^>]*type="submit"[^>]*>/g)].map((m) => m[0]);
    expect(submits.length).toBeGreaterThan(0);
    for (const submit of submits) expect(submit).toContain('disabled=""');
  });

  it("five tabs: Home, Practice, Lessons, History, Account; the Account tab is a direct link (no menu), the grey current tab", async () => {
    const markup = await html(ProfilePage(props({ mock: "1" })));
    const nav = markup.slice(markup.indexOf('<nav aria-label="Asosiy"'), markup.indexOf("</nav>"));
    const labels = [...nav.matchAll(/aria-label="([^"]+)"/g)].map((m) => m[1]).filter((l) => l !== "Asosiy");
    expect(labels).toEqual(["Bosh sahifa", "Mashq", "Darslar", "Tarix", "Hisob"]);
    expect(nav).not.toContain("aria-haspopup");
    expect(nav).not.toContain("Settings");
    const current = [...markup.matchAll(/<(a|button|span)\b[^>]*aria-current="page"[^>]*>/g)].map((m) => m[0]);
    expect(current).toHaveLength(1);
    expect(current[0]).toMatch(/^<a\b/);
    expect(current[0]).toContain('aria-label="Hisob"');
    expect(current[0]).toContain('href="/profile?mock=1"');
    // The grey pill is the icon inside the link (15 Dec: the tab's name sits under it on phones).
    const inside = markup.slice(markup.indexOf(current[0]), markup.indexOf("</a>", markup.indexOf(current[0])));
    expect(inside).toContain("bg-selected");
    expect(inside).not.toContain("bg-primary");
    expect(inside).toContain(">Hisob</span>");
  });

  it("/settings redirects to the Account page, keeping mock mode", async () => {
    const digest = async (query: Query) => {
      try {
        await SettingsPage(props(query));
      } catch (error) {
        return String((error as { digest?: string }).digest);
      }
      return "no redirect";
    };
    expect(await digest({ mock: "1" })).toContain(";/profile?mock=1;");
  });
});

describe("Mikrofonni tekshirish on the practice brief", () => {
  it("a grey 'Mikrofonni tekshirish' before Tayyorlanishni boshlash, which stays the only black button", async () => {
    const markup = await html(PracticePage(props({ mock: "1" }, { taskId: "b2-part2-a-tradition" })));
    const main = mainOf(markup);
    expect(main).toContain("Mikrofonni tekshirish");
    expect(main).toContain("Hech narsa saqlanmaydi va yuborilmaydi.");
    expect(main.indexOf("Mikrofonni tekshirish")).toBeLessThan(main.indexOf("Tayyorlanishni boshlash"));
    const check = main.match(/<button\b[^>]*>(?:(?!<\/button>).)*Mikrofonni tekshirish/s)![0];
    expect(check).toContain("bg-well");
    expect(check).not.toContain("bg-primary");
    expect(check).toContain('disabled=""'); // waits for the page, like Tayyorlanishni boshlash
    const black = main.match(BLACK)!;
    expect(black).toHaveLength(1);
    expect(main.slice(main.indexOf(black[0])).replace(/<[^>]+>/g, "").trimStart()).toMatch(/^Tayyorlanishni boshlash/);
  });
});

describe("Darslar in mock mode", () => {
  it("no result links to an old lesson any more (they are retired): no \"Qanday qilishni o’rganing\"", async () => {
    for (const query of [{ demo: "demo-5" }, { demo: "picture.b2-part2-advice-from-someone" }, { demo: "bare.b2-part2-advice-from-someone" }]) {
      const markup = await html(ResultPage(props({ mock: "1", ...query })));
      expect(markup, JSON.stringify(query)).not.toContain("Qanday qilishni o’rganing");
      expect(markup).not.toMatch(/href="\/lessons\/l-t/);
    }
  });

  it("/lessons: Speakingga tanishtiruv, Part 1 (1.1 · 1.2), Part 2, Part 3; Part 1 (a page with 1.1 and 1.2), Part 2 and Part 3 open their lessons maps, and Speakingga tanishtiruv opens its lesson", async () => {
    const markup = await html(LessonsPage(props({ mock: "1" })));
    const main = mainOf(markup);
    expect(main).toContain("Darslar");
    const order = ["Speakingga tanishtiruv", "Part 1", "Part 2", "Part 3"].map((t) => main.indexOf(t));
    expect(order.every((i, k) => i > 0 && (k === 0 || i > order[k - 1]))).toBe(true);
    // Part 1 is one row like Part 2 and Part 3: no nested halves, "X / Y tugallandi" (1.1 and 1.2 together) and no "ta dars".
    expect(main).not.toContain("Part 1.1");
    expect(main).not.toContain("Part 1.2");
    expect(main).toContain("0 / 17 tugallandi");
    expect(main).not.toMatch(/ta (qisqa )?dars/);
    expect(main).not.toContain("Tez kunda");
    const links = [...main.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map((m) => m[1].replaceAll("&amp;", "&"));
    expect(links).toEqual(["/learn/speaking-intro?mock=1", "/learn?part=1&mock=1", "/learn?mock=1", "/learn/part-3?mock=1"]);
    expect(main.match(BLACK)).toBeNull();
    expect(markup).not.toMatch(SMALL);
    expectMockLinksOnly(markup);
  });

  it("an old lesson link lands on Darslar, the old Part 2 course on the lessons map", async () => {
    const digest = async (page: () => Promise<unknown>) => {
      try {
        await page();
      } catch (error) {
        return String((error as { digest?: string }).digest);
      }
      return "no redirect";
    };
    expect(await digest(() => LessonPage(props({ mock: "1", demo: "demo-5" }, { lessonId: "l-t1" })))).toContain(";/lessons?mock=1;");
    expect(await digest(() => OldPart2Page(props({ mock: "1" })))).toContain(";/learn?mock=1;");
  });
});

describe("real pages on the same Preview keep refusing", () => {
  it("the real Darslar page fails the configuration check", async () => {
    await expect(LessonsPage(props({}))).rejects.toMatchObject({ status: 503 });
  });

  it("History, the practice page and the task list fail the configuration check; no demo label anywhere", async () => {
    await expect(HistoryPage(props({}))).rejects.toMatchObject({ status: 503, code: "service_not_configured" });
    await expect(PracticePage(props({}, { taskId: "b2-part2-happy-day" }))).rejects.toMatchObject({ status: 503 });
    await expect(TaskListPage(props({}))).rejects.toMatchObject({ status: 503 });
    // ?mock=0 or any other value is not mock mode.
    await expect(HistoryPage(props({ mock: "0" }))).rejects.toMatchObject({ status: 503 });
  });

  it("the real dashboard reads the caller's identity (and so fails without a database), never the demo", async () => {
    await expect(DashboardPage(props({}))).rejects.toThrow("mock mode touched identity");
    touched.identity = 0; // expected here: this is the real page
  });
});
