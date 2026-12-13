import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const sdk = { __loaded: false, init: vi.fn(), capture: vi.fn() };
vi.mock("posthog-js", () => ({ default: sdk }));

async function fresh() {
  vi.resetModules();
  sdk.__loaded = false;
  sdk.init.mockReset().mockImplementation(() => {
    sdk.__loaded = true;
  });
  sdk.capture.mockReset();
  return import("./posthog-client");
}

describe("posthog-client", () => {
  // A browser is all the loader needs: `window` with timers (the unit tests run in Node).
  beforeAll(() => vi.stubGlobal("window", globalThis));
  afterAll(() => vi.unstubAllGlobals());
  beforeEach(() => vi.useRealTimers());

  it("queues calls until PostHog loads, then runs them in order", async () => {
    const ph = await fresh();
    ph.onPostHog((p) => p.capture("first"));
    ph.onPostHog((p) => p.capture("second"));
    expect(sdk.capture).not.toHaveBeenCalled();
    ph.configurePostHog((p) => p.init("token"));
    ph.loadPostHogNow();
    await vi.waitFor(() => expect(sdk.capture).toHaveBeenCalledTimes(2));
    expect(sdk.capture.mock.calls.map((c) => c[0])).toEqual(["first", "second"]);
    expect(ph.postHogReady()).toBe(true);
    ph.onPostHog((p) => p.capture("now"));
    expect(sdk.capture).toHaveBeenLastCalledWith("now");
  });

  it("does nothing without a configuration (no token), and caps the queue", async () => {
    const ph = await fresh();
    for (let i = 0; i < 150; i++) ph.onPostHog((p) => p.capture(`e${i}`));
    ph.loadPostHogNow();
    await new Promise((r) => setTimeout(r, 20));
    expect(sdk.init).not.toHaveBeenCalled();
    ph.configurePostHog((p) => p.init("token"));
    ph.loadPostHogNow();
    await vi.waitFor(() => expect(sdk.capture).toHaveBeenCalledTimes(100));
  });

  it("drops the queue when init leaves PostHog unloaded", async () => {
    const ph = await fresh();
    sdk.init.mockImplementation(() => undefined);
    ph.onPostHog((p) => p.capture("lost"));
    ph.configurePostHog((p) => p.init("token"));
    ph.loadPostHogNow();
    await new Promise((r) => setTimeout(r, 20));
    expect(sdk.capture).not.toHaveBeenCalled();
    expect(ph.postHogReady()).toBe(false);
  });

  it("postHogSoon loads now and resolves with PostHog, or null after the timeout", async () => {
    let ph = await fresh();
    ph.configurePostHog((p) => p.init("token"));
    await expect(ph.postHogSoon(1000)).resolves.toBe(sdk);

    ph = await fresh();
    await expect(ph.postHogSoon(10)).resolves.toBeNull();
  });

  it("a failing call never breaks the others", async () => {
    const ph = await fresh();
    ph.onPostHog(() => {
      throw new Error("boom");
    });
    ph.onPostHog((p) => p.capture("after"));
    ph.configurePostHog((p) => p.init("token"));
    ph.loadPostHogNow();
    await vi.waitFor(() => expect(sdk.capture).toHaveBeenCalledWith("after"));
  });
});
