import { useSyncExternalStore } from "react";

/*
 * The pages this tab has been through, so a back control can return to where the student really came from (25 Dec: every
 * back link was a new visit to a fixed page, so back from Narxlar opened from Hisob went to Mashq, and the phone's own back
 * button then returned to the page just left, round and round).
 *
 * Each browser history entry carries its place in the trail (`history.state.cefroTrail`); the addresses are kept in
 * sessionStorage, so they survive a reload. Arriving from another site, a typed address or a link in Telegram starts a new
 * trail: nothing here can ever send the student out of CEFRO.
 */

const KEY = "cefro.trail";
const STATE_KEY = "cefroTrail";
const MAX = 60;

export interface Trail {
  /** Addresses ("/history?part=2"), oldest first. */
  urls: string[];
  /** Where the student is now. */
  at: number;
}

/** "Tasodifiy mavzu" (`/practice/random/2`) only picks a topic and redirects to it, in the same history entry: never a page the student was on. */
const isRedirect = (url: string | undefined) => url !== undefined && /^\/practice\/random\//.test(url);

/**
 * The trail after arriving at `url`. `stamp`: the place this history entry already had (back, forward, reload), if any.
 * `popped`: the browser moved through its history. `replacing`: the last entry was replaced, not left behind.
 */
export function arrive(trail: Trail, url: string, move: { stamp: number | null; popped: boolean; replacing: boolean }): Trail {
  const { urls, at } = trail;
  if (move.stamp !== null && move.stamp < urls.length) {
    if (urls[move.stamp] === url) return { urls, at: move.stamp };
    // The same entry under a changed address (a page that tidies its own query): still the same place.
    if (!move.popped) return { urls: urls.map((u, i) => (i === move.stamp ? url : u)), at: move.stamp };
  }
  if (move.popped) {
    // An entry that lost its stamp (a refresh rewrites the entry): the nearest visit to this address, backwards first.
    const back = urls.lastIndexOf(url, Math.max(0, at - 1));
    if (at > 0 && back >= 0) return { urls, at: back };
    const forward = urls.indexOf(url, at + 1);
    return forward >= 0 ? { urls, at: forward } : { urls: [url], at: 0 };
  }
  if (urls[at] === url) return trail;
  const kept = [...urls.slice(0, move.replacing || isRedirect(urls[at]) ? at : at + 1), url].slice(-MAX);
  return { urls: kept, at: kept.length - 1 };
}

let trail: Trail = { urls: [], at: -1 };
let loaded = false;
let popped = false;
let replacing = false;
const listeners = new Set<() => void>();

const stampOf = (): number | null => {
  const value = (window.history.state as Record<string, unknown> | null)?.[STATE_KEY];
  return typeof value === "number" ? value : null;
};

/** The page before this one was a page of this site, in this tab. */
function continues(): boolean {
  if (stampOf() !== null) return true; // reload, back or forward into a page we know
  try {
    return !!document.referrer && new URL(document.referrer).origin === window.location.origin;
  } catch {
    return false;
  }
}

function load(): void {
  loaded = true;
  if (!continues()) return;
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as Trail | null;
    if (saved && Array.isArray(saved.urls) && typeof saved.at === "number" && saved.urls.every((u) => typeof u === "string")) trail = saved;
  } catch {
    // No storage (private mode): the trail lives as long as the page does.
  }
}

/** Called once for every address the student arrives at (NavTrail). */
export function recordArrival(url: string): void {
  if (!loaded) load();
  trail = arrive(trail, url, { stamp: stampOf(), popped, replacing });
  popped = false;
  replacing = false;
  try {
    if (stampOf() !== trail.at) window.history.replaceState({ ...((window.history.state as object | null) ?? {}), [STATE_KEY]: trail.at }, "");
    window.sessionStorage.setItem(KEY, JSON.stringify(trail));
  } catch {
    // The back controls then use their page's parent.
  }
  for (const on of listeners) on();
}

/** Back or forward. A step inside one page (a lesson's screens) is not a move along the trail. */
export function notePop(): void {
  popped = `${window.location.pathname}${window.location.search}` !== trail.urls[trail.at];
}

/** Say it before a `replace` navigation: the page being left is not somewhere to come back to. */
export function noteReplace(): void {
  replacing = true;
}

/** An answer being recorded puts an entry of its own on top of the page's (LeaveGuard). */
export const GUARD_KEY = "cefroGuard";
export const isGuardEntry = (): boolean => Boolean((window.history.state as Record<string, unknown> | null)?.[GUARD_KEY]);

/**
 * Opens a page in place of this entry, for a page that must not be returned to by accident: a result takes the place of the
 * recording that led to it. On top of a LeaveGuard entry that entry is what goes, and the page itself stays one step back.
 */
export function openInPlace(router: { replace: (href: string) => void }, href: string): void {
  if (!isGuardEntry()) noteReplace();
  router.replace(href);
}

/** The address before `here` in this tab, or null. Right also while the new page is being drawn, before it is recorded. */
export function previousUrl(here: string): string | null {
  if (trail.urls[trail.at] === here) return trail.urls[trail.at - 1] ?? null;
  return popped ? null : (trail.urls[trail.at] ?? null);
}

export function usePreviousUrl(here: string): string | null {
  return useSyncExternalStore(
    (on) => {
      listeners.add(on);
      return () => void listeners.delete(on);
    },
    () => previousUrl(here),
    () => null,
  );
}

/**
 * The student's last visit in this tab to the same list as `href` (same page, same `part`), with what it had in its address
 * (the highlighted lesson); else `href` itself. For a page reached through a redirect, where the page before is not a place.
 */
export function lastVisitTo(href: string, urls: readonly string[] = trail.urls.slice(0, trail.at)): string {
  const list = (url: string) => {
    const u = new URL(url, "http://x");
    return `${u.pathname}|${u.searchParams.get("part") ?? ""}|${u.searchParams.get("mock") ?? ""}`;
  };
  return [...urls].reverse().find((url) => list(url) === list(href)) ?? href;
}

/** The names of the pages a student goes back to. A page not listed here (a task, a form) is not a place to return to. */
const PLACES: readonly [RegExp, string][] = [
  [/^\/dashboard$/, "Bosh sahifa"],
  [/^\/practice$/, "Mashq"],
  [/^\/lessons$/, "Darslar"],
  [/^\/learn(\/part-3)?$/, "Darslar"],
  [/^\/history$/, "Tarix"],
  [/^\/profile$/, "Hisob"],
  [/^\/practice\/mock\/[^/]+$/, "Mock imtihon"],
  [/^\/result(\/[^/]+)?$/, "Natija"],
];

/** A part's own screen on Mashq (`/practice?part=2`) goes by the part's name. */
function partScreenName(url: string): string | null {
  const part = url.match(/^\/practice\?(?:[^#]*&)?part=([\d.]+)/)?.[1];
  return part ? `Part ${part}` : null;
}

export function placeName(url: string): string | null {
  const part = partScreenName(url);
  if (part) return part;
  const path = url.split(/[?#]/)[0];
  return PLACES.find(([pattern]) => pattern.test(path))?.[1] ?? null;
}

/**
 * Where a back control goes. `visited`: that page is the one before this in the browser's history, so going back is one step
 * back (its scroll and filters are kept). Otherwise the page's parent opens in place of this one.
 */
export function backTarget(here: string, previous: string | null, parent: { href: string; label: string }): { href: string; label: string; visited: boolean } {
  const path = (url: string) => url.split(/[?#]/)[0];
  if (previous && path(previous) !== path(here)) {
    if (path(previous) === path(parent.href) && (path(parent.href) !== "/learn" || previous === parent.href)) return { href: previous, label: partScreenName(previous) ?? parent.label, visited: true };
    const label = placeName(previous);
    if (label) return { href: previous, label, visited: true };
  }
  if (previous === parent.href) return { ...parent, visited: true }; // the same page with another query: /learn?part=1 → ?part=1.1
  return { ...parent, visited: false };
}
