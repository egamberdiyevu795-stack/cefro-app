import { describe, expect, it } from "vitest";
import { arrive, backTarget, placeName, type Trail, lastVisitTo } from "./nav-trail";

const start: Trail = { urls: [], at: -1 };
const push = (trail: Trail, url: string) => arrive(trail, url, { stamp: null, popped: false, replacing: false });
const pop = (trail: Trail, url: string, stamp: number | null) => arrive(trail, url, { stamp, popped: true, replacing: false });
const before = (trail: Trail) => trail.urls[trail.at - 1] ?? null;

describe("the trail of visited pages", () => {
  it("follows new pages, back, forward and a new page after going back", () => {
    let t = push(push(push(start, "/history"), "/result/1"), "/pricing");
    expect(before(t)).toBe("/result/1");
    t = pop(t, "/result/1", 1);
    expect(before(t)).toBe("/history");
    expect(before(pop(t, "/pricing", 2))).toBe("/result/1");
    expect(push(t, "/profile")).toEqual({ urls: ["/history", "/result/1", "/profile"], at: 2 });
  });

  it("opening a page again is a new visit, not a step back", () => {
    const t = push(push(push(start, "/dashboard"), "/practice"), "/dashboard");
    expect(t.at).toBe(2);
    expect(before(t)).toBe("/practice");
  });

  it("a replaced page is not somewhere to go back to; an entry that lost its stamp is found by its address", () => {
    const t = push(push(start, "/history"), "/result/1");
    expect(arrive(t, "/profile", { stamp: null, popped: false, replacing: true })).toEqual({ urls: ["/history", "/profile"], at: 1 });
    expect(pop(t, "/history", null).at).toBe(0);
    expect(pop(t, "/never-seen", null)).toEqual({ urls: ["/never-seen"], at: 0 });
  });

  it("a random topic goes back to the part it was picked from: the page that picked it only redirects", () => {
    const t = push(push(push(start, "/practice?part=2"), "/practice/random/2"), "/practice/speaking/x");
    expect(t).toEqual({ urls: ["/practice?part=2", "/practice/speaking/x"], at: 1 });
    expect(backTarget("/practice/speaking/x", before(t), { href: "/practice", label: "Mashq" })).toEqual({ href: "/practice?part=2", label: "Part 2", visited: true });
  });

  it("a page that changes its own address stays in its place", () => {
    const t = push(push(start, "/learn"), "/learn/part-2-lesson-1?at=end");
    expect(arrive(t, "/learn/part-2-lesson-1", { stamp: 1, popped: false, replacing: false })).toEqual({ urls: ["/learn", "/learn/part-2-lesson-1"], at: 1 });
  });
});

describe("where back goes", () => {
  const parent = { href: "/practice", label: "Mashq" };
  it("returns to the page the student came from, by its name", () => {
    expect(backTarget("/pricing", "/profile", parent)).toEqual({ href: "/profile", label: "Hisob", visited: true });
    expect(backTarget("/result/1", "/history?part=2", parent)).toEqual({ href: "/history?part=2", label: "Tarix", visited: true });
    expect(backTarget("/practice/speaking/x", "/practice?mock=1", { href: "/practice?mock=1", label: "Mashq" }).visited).toBe(true);
  });
  it("opens the page above when there is no page before, or it is not a place to return to", () => {
    for (const previous of [null, "/practice/speaking/x", "/login", "/register"]) expect(backTarget("/result/1", previous, parent)).toEqual({ ...parent, visited: false });
  });
  it("Part 1's list and its two halves are one address with another query", () => {
    const part1 = { href: "/learn?part=1", label: "Part 1" };
    expect(backTarget("/learn?part=1.1", "/learn?part=1", part1)).toEqual({ ...part1, visited: true });
    expect(backTarget("/learn?part=1.1", "/learn?part=1.2", part1)).toEqual({ ...part1, visited: false });
    expect(backTarget("/learn?part=1.1", "/dashboard", part1)).toEqual({ href: "/dashboard", label: "Bosh sahifa", visited: true });
  });
  it("names only pages worth returning to", () => {
    expect(placeName("/practice/mock/123")).toBe("Mock imtihon");
    expect(placeName("/practice/mock")).toBeNull();
    expect(placeName("/learn/part-2-lesson-1")).toBeNull();
  });
});

describe("lastVisitTo", () => {
  const trail = ["/learn?dars=part-2-lesson-4", "/learn?part=1.2&dars=part-1-2-lesson-3", "/learn/part-1-2-lesson-0"];
  it("the student's last visit to the same list, with its highlighted lesson", () => {
    expect(lastVisitTo("/learn?part=1.2", trail)).toBe("/learn?part=1.2&dars=part-1-2-lesson-3");
    expect(lastVisitTo("/learn", trail)).toBe("/learn?dars=part-2-lesson-4");
  });
  it("never another part's list: the address itself when that list was not visited", () => {
    expect(lastVisitTo("/learn?part=1.1", trail)).toBe("/learn?part=1.1");
    expect(lastVisitTo("/learn/part-3", trail)).toBe("/learn/part-3");
  });
});
