import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

/*
 * The signed-out pages (home, sign in, Hisob ochish): wording, links, one black button, no text under 11 px,
 * no header menu or navigation tabs, and a signed-in visitor on home goes to the dashboard.
 */

const state = vi.hoisted(() => ({ bot: null as string | null, signedIn: false, live: { "1.1": false, "1.2": false, "2": true, "3": false } as Record<string, boolean> }));
vi.mock("@/config/features", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/config/features")>();
  return { ...original, PART_LIVE: state.live };
});
vi.mock("@/server/identity/current-user", () => ({ isSignedIn: async () => state.signedIn }));
vi.mock("@/server/auth/telegram-plugin", () => ({ telegramBotName: () => state.bot }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<object>()), connection: async () => undefined }));

import EntryLayout from "@/app/(entry)/layout";
import LoginPage from "@/app/(entry)/login/page";
import HomePage from "@/app/(entry)/landing/page";
import RegisterPage from "@/app/(entry)/register/page";
import { partTiles } from "@/features/dashboard/progress";
import { PLAN } from "@/config/pricing";
import { LANDING_PARTS } from "./landing-parts-copy";
import { ALL_PARTS_OPEN, DEMO_HREF, HOME, LANDING, REGISTER, SIGN_IN, entryHref, examStatus } from "./content";

/** The real release switches (src/config/features.ts), which the mock above replaces for the pages. */
const { PART_LIVE: REAL_PART_LIVE } = await vi.importActual<typeof import("@/config/features")>("@/config/features");

const props = (query: Record<string, string> = {}) => ({ params: Promise.resolve({}), searchParams: Promise.resolve(query) }) as never;
const render = async (page: Promise<unknown>) => renderToStaticMarkup((await EntryLayout({ children: (await page) as React.ReactNode })) as React.ReactElement);
const text = (markup: string) => markup.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
const BLACK = /<(a|button)\b[^>]*class="[^"]*\bbg-primary text-on-primary\b/g;
/** Any text size under the 11 px caption: old small utilities or an arbitrary px size under 11. */
const SMALL = /text-\[(\d|10)(\.\d+)?px\]|text-xs\b|text-\[0\.[0-6]/;
/** The old (pre-design-system) tokens and components. */
const OLD = /\b(text-muted|text-ink|text-brand|bg-surface|border-border|text-subtle)\b/;

beforeEach(() => {
  state.bot = null;
  state.signedIn = false;
  Object.assign(state.live, { "1.1": false, "1.2": false, "2": true, "3": false });
});

describe("signed-out home", () => {
  it("says what the brief says, for the whole exam, and claims nothing else", async () => {
    const markup = await render(HomePage(props()));
    const page = text(markup);
    expect(HOME.eyebrow).toBe("UZBMB multilevel speaking");
    expect(HOME.heading).toBe("Speaking imtihonidan oldin nimani tuzatish kerakligini aniq biling");
    expect(HOME.line).toBe("Imtihondagidek savollarga ovoz chiqarib javob bering, o’z so’zlaringizni ko’ring, bitta narsani tuzatib, qayta urinib ko’ring.");
    expect(HOME.steps.map(({ title, detail }) => [title, detail])).toEqual([
      ["Imtihondagidek gapiring", "Imtihondagidek savollar, rasmlar va vaqt."],
      ["O’z so’zlaringizni ko’ring", "Nima yaxshi chiqdi va nimani yaxshilash kerak."],
      ["Bitta narsani tuzating, keyin qayta urining", "Natija berdimi, ko’ring."],
    ]);
    for (const words of ["CEFRO", "Kirish", HOME.eyebrow, HOME.heading, HOME.line, "Bepul boshlash", ...HOME.steps.flatMap((s) => [s.title, s.detail])]) {
      expect(page).toContain(words);
    }
    // One icon per step.
    expect(markup.match(/<li\b[^>]*>\s*<span[^>]*><svg\b/g)).toHaveLength(3);
    // The last line of the page, after the status list: small (11 px caption) and grey (fg-muted, AA on the page).
    expect(HOME.builtBy).toBe("Multileveldan C1 natija olgan ingliz tili o‘qituvchisi tomonidan UZBMB nomzodlari uchun yaratilgan.");
    const last = /<p class="([^"]*)" data-testid="built-by">([^<]*)<\/p>/.exec(markup);
    expect(last?.[2]).toBe(HOME.builtBy);
    expect(last?.[1]).toContain("text-caption text-fg-muted");
    expect(markup.indexOf('data-testid="exam-status"')).toBeLessThan(markup.indexOf('data-testid="built-by"'));
    expect(page.trim().endsWith(HOME.builtBy)).toBe(true);
    // The example feedback card is gone; no claims.
    expect(page).not.toContain("Example feedback");
    expect(page).not.toMatch(/Passed|Failed|under 18|under-18|18 or older|\bfree\b|rating|review|testimonial|students|★/i);
  });

  it("every black button opens the start question, no account needed (Umid, 29 Dec: top bar, hero and the end of the page); a grey Kirish next to the hero's; no Hisob yaratish, no demo link in normal use", async () => {
    const markup = await render(HomePage(props()));
    const black = markup.match(/<(?:a|button)\b[^>]*\bbg-primary text-on-primary\b[^>]*>/g) ?? [];
    expect(black).toHaveLength(3);
    for (const button of black) expect(button).toContain('href="/start"');
    const tag = (label: string) => new RegExp(`<a\\b[^>]*>${label}</a>`).exec(markup)?.[0] ?? "";
    expect(tag("Bepul boshlash")).toMatch(/href="\/start"/);
    expect(tag("Bepul boshlash")).toContain("bg-primary");
    expect(markup).not.toContain("Hisob yaratish");
    expect(markup).not.toContain('href="/register"');
    // Normal use shows only the visitor's own work: no demo result link (mock mode keeps it, below).
    expect(markup).not.toContain(HOME.demo);
    expect(markup).not.toContain("demo=");
    // Sign in stays in the top bar for returning students, never black.
    const header = /<header\b[\s\S]*?<\/header>/.exec(markup)?.[0] ?? "";
    const link = /<a\b[^>]*>Kirish<\/a>/.exec(header)?.[0] ?? "";
    expect(link).toContain('href="/login"');
    expect(link).not.toContain("bg-primary");
    // The second call to action (Umid, 29 Dec): "Kirish" beside the hero's black button, grey.
    const hero = /<\/header>[\s\S]*?<main\b/.exec(markup)?.[0] ?? "";
    const second = /<a\b[^>]*>Kirish<\/a>/.exec(hero)?.[0] ?? "";
    expect(second).toContain('href="/login"');
    expect(second).not.toContain("bg-primary");
  });

  it("mock mode: the first lesson and Sign in keep ?mock=1; a grey Namuna natijani ko’rish opens a demo result with ?mock=1", async () => {
    const markup = await render(HomePage(props({ mock: "1" })));
    expect(markup).toContain('href="/start?mock=1"');
    expect(markup).toContain('href="/login?mock=1"');
    expect(markup).toContain('href="/pricing?mock=1"');
    expect(markup).not.toContain('href="/start"');
    expect(DEMO_HREF).toBe("/result?demo=demo-5&mock=1");
    const demo = new RegExp(`<a\\b[^>]*>${HOME.demo}</a>`).exec(markup)?.[0] ?? "";
    expect(demo).toContain('href="/result?demo=demo-5&amp;mock=1"');
    expect(demo).toContain("bg-card");
    expect(demo).not.toContain("bg-primary");
  });

  it("after Hisobimni o’chirish: the deleted message on top (never in mock mode)", async () => {
    expect(await render(HomePage(props({ deleted: "1" })))).toContain('data-testid="account-deleted"');
    expect(await render(HomePage(props({ deleted: "1", mock: "1" })))).not.toContain('data-testid="account-deleted"');
  });
});

describe("the landing page's sections (design approved by Umid, 28 Dec)", () => {
  it("shows our own drawings and prices from the one config file, and only the six students who agreed", async () => {
    const markup = await render(HomePage(props()));
    const page = text(markup);
    for (const [src] of LANDING_PARTS.flatMap((p) => p.pictures)) expect(src).toMatch(/^\/tasks\/[\w/-]+\.svg$/); // never the stock photos
    expect(page).toContain(`${PLAN.checks} ta AI tekshiruv va ${PLAN.mocks} ta to‘liq mock`);
    for (const [question, answer] of LANDING.faq) for (const words of [question, answer]) expect(markup).toContain(words);
    // Umid confirmed on 29 Dec that these six agreed. Anyone new needs their own yes first: this repository is public.
    const names = [...markup.matchAll(/<figcaption><b>([^<]+)<\/b>/g)].map((m) => m[1]);
    expect(names).toEqual(["С.", "Рухшона", "Avazovich", "Давлат", "Т.С", "Илёс"]);
    expect(markup).not.toContain("/fikrlar/"); // the pictures load only on a tap
    expect(HOME.heading.endsWith(LANDING.boxed)).toBe(true);
  });
});

describe("which exam parts are open (from PART_LIVE, the dashboard's switches)", () => {
  const ONLY_PART_2 = { "1.1": false, "1.2": false, "2": true, "3": false } as const;
  const ALL = { "1.1": true, "1.2": true, "2": true, "3": true } as const;
  const NONE = { "1.1": false, "1.2": false, "2": false, "3": false } as const;
  const statusOf = (markup: string) => text(/<section\b[^>]*data-testid="exam-status"[\s\S]*?<\/section>/.exec(markup)?.[0] ?? "").trim();

  it("only Part 2 live: Part 1 and 3 Tez kunda, Part 2 Open", async () => {
    expect(examStatus(ONLY_PART_2)).toEqual({
      kind: "list",
      rows: [
        { label: "Part 1 · A1–B1", open: false, status: "Tez kunda" },
        { label: "Part 2 · B2", open: true, status: "Ochiq" },
        { label: "Part 3 · C1", open: false, status: "Tez kunda" },
      ],
    });
    Object.assign(state.live, ONLY_PART_2);
    const page = text(await render(HomePage(props())));
    expect(page).toMatch(/Part 1 · A1–B1 Tez kunda Part 2 · B2 Ochiq Part 3 · C1 Tez kunda/);
    expect(page.match(/Tez kunda/g)).toHaveLength(2);
    expect(page).not.toContain(ALL_PARTS_OPEN);
  });

  it("all live: the single line, and no Tez kunda anywhere", async () => {
    expect(examStatus(ALL)).toEqual({ kind: "all-open", text: "Uchala qism ham ochiq." });
    Object.assign(state.live, ALL);
    const markup = await render(HomePage(props()));
    expect(statusOf(markup)).toBe("Imtihon qismlari Uchala qism ham ochiq.");
    expect(text(markup)).not.toMatch(/Tez kunda/i);
    expect(text(markup)).not.toMatch(/Part 1 ·|Part 2 ·|Part 3 ·/);
  });

  it("none live: every part Tez kunda, none Open", async () => {
    expect(examStatus(NONE)).toEqual({
      kind: "list",
      rows: [
        { label: "Part 1 · A1–B1", open: false, status: "Tez kunda" },
        { label: "Part 2 · B2", open: false, status: "Tez kunda" },
        { label: "Part 3 · C1", open: false, status: "Tez kunda" },
      ],
    });
    Object.assign(state.live, NONE);
    const page = text(await render(HomePage(props())));
    expect(page.match(/Tez kunda/g)).toHaveLength(3);
    expect(page).not.toMatch(/\bOpen\b/);
  });

  it("Part 1 is Open only when both 1.1 and 1.2 are live; Tez kunda appears only for a part that is not live", () => {
    const part1 = (live: Record<"1.1" | "1.2" | "2" | "3", boolean>) => {
      const status = examStatus(live);
      return status.kind === "all-open" ? "Ochiq" : status.rows[0].status;
    };
    expect(part1({ ...NONE, "1.1": true })).toBe("Tez kunda");
    expect(part1({ ...NONE, "1.2": true })).toBe("Tez kunda");
    expect(part1({ ...NONE, "1.1": true, "1.2": true })).toBe("Ochiq");
    // Every combination of the four switches.
    for (let bits = 0; bits < 16; bits++) {
      const live = { "1.1": !!(bits & 1), "1.2": !!(bits & 2), "2": !!(bits & 4), "3": !!(bits & 8) };
      const status = examStatus(live);
      const open = [live["1.1"] && live["1.2"], live["2"], live["3"]];
      if (open.every(Boolean)) expect(status.kind).toBe("all-open");
      else if (status.kind === "list") expect(status.rows.map((r) => r.status)).toEqual(open.map((o) => (o ? "Ochiq" : "Tez kunda")));
      else throw new Error("expected a list");
    }
  });

  it("the default is the real switches, the same ones the dashboard's part tiles read", () => {
    const status = examStatus(REAL_PART_LIVE);
    const tiles = partTiles([], REAL_PART_LIVE);
    const tileLive = (part: string) => tiles.find((t) => t.part === part)!.href !== null;
    const expected = [tileLive("1.1") && tileLive("1.2"), tileLive("2"), tileLive("3")];
    if (status.kind === "all-open") expect(expected.every(Boolean)).toBe(true);
    else expect(status.rows.map((r) => r.open)).toEqual(expected);
  });
});

describe("signed-out pages", () => {
  it("no header menu, no navigation tabs, no old styles, no text under 11 px", async () => {
    for (const page of [HomePage(props()), LoginPage(props()), RegisterPage(props())]) {
      const markup = await render(page);
      expect(markup).not.toContain('data-testid="account-status"');
      expect(markup).not.toContain('aria-label="Asosiy"');
      expect(markup).not.toMatch(SMALL);
      expect(markup).not.toMatch(OLD);
      expect(markup.match(/<h1\b/g)).toHaveLength(1);
    }
  });

  it("a signed-in visitor goes to the dashboard", async () => {
    state.signedIn = true;
    await expect(HomePage(props())).rejects.toMatchObject({ digest: expect.stringContaining("/dashboard") });
    // Mock mode never looks anyone up.
    await expect(HomePage(props({ mock: "1" }))).resolves.toBeTruthy();
  });
});

describe("sign in and Hisob ochish", () => {
  it("sign in: Xush kelibsiz, email, password, the black Sign in, Yangimisiz? Hisob ochish (keeping ?next=)", async () => {
    const markup = await render(LoginPage(props({ next: "/history" })));
    const page = text(markup);
    expect(SIGN_IN.heading).toBe("Xush kelibsiz");
    expect(markup).toMatch(/<h1\b[^>]*>Xush kelibsiz<\/h1>/);
    expect(page).toContain("Yangimisiz? Hisob ochish");
    expect(markup).toContain('name="email"');
    expect(markup).toContain('name="password"');
    expect(markup).not.toContain('name="name"');
    const black = markup.match(BLACK) ?? [];
    expect(black).toHaveLength(1);
    expect(markup).toMatch(/<button[^>]*type="submit"[^>]*>Kirish<\/button>/);
    expect(markup).toContain('href="/register?next=%2Fhistory"');
  });

  it("Hisob ochish: Natijalaringizni saqlang, email and password only (no name) with its hint, the black Hisob ochish, Hisobingiz bormi? Kirish", async () => {
    const markup = await render(RegisterPage(props()));
    const page = text(markup);
    expect(REGISTER.heading).toBe("Natijalaringizni saqlang");
    expect(REGISTER.line).toBe("Javoblaringiz, fikrlar va rivojingiz hisobingizda saqlanadi, shunda yaxshilanayotganingizni ko’rasiz.");
    expect(markup).toMatch(/<h1\b[^>]*>Natijalaringizni saqlang<\/h1>/);
    expect(page).toContain(REGISTER.line);
    expect(page).toContain("Kamida 8 ta belgi.");
    expect(page).toContain("Hisobingiz bormi? Kirish");
    for (const field of ["email", "password"]) expect(markup).toContain(`name="${field}"`);
    expect(markup).not.toContain('name="name"');
    // Email and password, plus the two role choices ("O’quvchi" is picked; the teacher terms appear only for "Ustoz").
    expect(markup.match(/<input\b/g)).toHaveLength(4);
    expect(markup.match(/<input\b[^>]*type="radio"/g)).toHaveLength(2);
    expect(page).toContain("O’quvchi");
    expect(page).toContain("Ustoz");
    expect(markup).not.toContain('name="terms"');
    expect(markup).toMatch(/<form\b[^>]*method="post"/);
    expect(markup).toMatch(/<button[^>]*type="submit"[^>]*disabled=""/); // until the scripts load
    expect(markup).toMatch(/aria-describedby="password-hint"/);
    expect(markup.match(BLACK) ?? []).toHaveLength(1);
    expect(markup).toMatch(/<button[^>]*type="submit"[^>]*>Hisob ochish<\/button>/);
    expect(markup).toContain('href="/login"');
  });

  it("the sign-in pages name no part; the home page shows one example of each part (Umid, 28 Dec), never only Part 2", async () => {
    for (const page of [LoginPage(props()), RegisterPage(props())]) expect(text(await render(page))).not.toMatch(/Part 2/i);
    const home = await render(HomePage(props()));
    for (const part of ["Part 1.1", "Part 1.2", "Part 2", "Part 3"]) expect(text(home)).toContain(part);
    for (const words of [HOME.eyebrow, HOME.heading, HOME.line, ...HOME.steps.flatMap((s) => [s.title, s.detail]), REGISTER.heading, REGISTER.line, SIGN_IN.heading]) {
      expect(words).not.toMatch(/Part\s*\d/i);
    }
  });

  it("entryHref keeps ?next= (never the default /) and ?mock=1", () => {
    expect(entryHref("/login")).toBe("/login");
    expect(entryHref("/login", { next: "/" })).toBe("/login");
    expect(entryHref("/register", { next: "/practice/speaking/x" })).toBe("/register?next=%2Fpractice%2Fspeaking%2Fx");
    expect(entryHref("/register", { mock: true })).toBe("/register?mock=1");
    expect(entryHref("/login", { next: "/history", mock: true })).toBe("/login?next=%2Fhistory&mock=1");
  });
});

describe("Hisob ochish: Telegram only (owner, 13 Dec)", () => {
  it("with Telegram login on: only the Telegram button, no email form", async () => {
    state.bot = "Cefrobot";
    const markup = await render(RegisterPage(props({ next: "/learn/part-2-lesson-1" })));
    expect(markup).toContain('data-testid="telegram-login"');
    expect(markup).not.toContain('data-testid="register-email"');
    expect(markup).not.toContain('type="email"');
  });

  it("with Telegram login off: the email form shows straight away, no fold", async () => {
    const markup = await render(RegisterPage(props()));
    expect(markup).not.toContain('data-testid="register-email"');
    expect(markup).not.toContain('data-testid="telegram-login"');
    expect(markup).toContain('type="email"');
  });
});
