import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { identifyOnLoad } from "./identify-on-load";

function fakePostHog(state: "anonymous" | "identified", optedOut = false) {
  return { get_property: vi.fn(() => state), identify: vi.fn(), opt_out_capturing: vi.fn(), has_opted_out_capturing: vi.fn(() => optedOut) };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

// Node test environment: a minimal browser window with sessionStorage.
function stubWindow() {
  const store = new Map<string, string>();
  vi.stubGlobal("window", {
    sessionStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
  });
}
beforeEach(stubWindow);
afterEach(() => vi.unstubAllGlobals());

describe("PostHog: a signed-in browser counts as the account, not a new visitor", () => {
  it("anonymous browser, signed in: identifies once per tab session, with the internal flag", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ userId: "u-1", internal: false })));
    vi.stubGlobal("fetch", fetchMock);
    const ph = fakePostHog("anonymous");
    identifyOnLoad(ph);
    await flush();
    await flush();
    expect(fetchMock).toHaveBeenCalledWith("/api/account/analytics-id", expect.objectContaining({ cache: "no-store" }));
    expect(ph.identify).toHaveBeenCalledWith("u-1", { internal: false });
    identifyOnLoad(ph); // next page in the same tab session: no second request
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("not signed in: no identify", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ userId: null }))));
    const ph = fakePostHog("anonymous");
    identifyOnLoad(ph);
    await flush();
    expect(ph.identify).not.toHaveBeenCalled();
  });

  it("already identified: checks once, never identifies again", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ userId: "u-1", internal: false }))));
    const ph = fakePostHog("identified");
    identifyOnLoad(ph);
    await flush();
    await flush();
    expect(ph.identify).not.toHaveBeenCalled();
    expect(ph.opt_out_capturing).not.toHaveBeenCalled();
  });

  it("owner, manager or test account: PostHog is switched off on this browser, never identified", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ userId: "owner", internal: true }))));
    const ph = fakePostHog("identified");
    identifyOnLoad(ph);
    await flush();
    await flush();
    expect(ph.opt_out_capturing).toHaveBeenCalledTimes(1);
    expect(ph.identify).not.toHaveBeenCalled();
  });

  it("already switched off: never asks the server", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    identifyOnLoad(fakePostHog("identified", true));
    await flush();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a failed request never throws", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    const ph = fakePostHog("anonymous");
    expect(() => identifyOnLoad(ph)).not.toThrow();
    await flush();
    expect(ph.identify).not.toHaveBeenCalled();
  });
});
