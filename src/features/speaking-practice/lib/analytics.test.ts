import { afterEach, describe, expect, it, vi } from "vitest";
import { track } from "./analytics";

function openPage(search: string) {
  vi.stubGlobal("window", { location: { search } });
  vi.stubGlobal("navigator", {});
}

describe("track", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("sends nothing in demo mode (?mock=1), even after the batch timer", () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("fetch", fetchMock);
    openPage("?mock=1");
    for (const name of ["shortcut_shown", "shortcut_opened", "copy_tapped", "middle_cue_peek", "speech_network_stop"] as const) track(name);
    vi.advanceTimersByTime(5000);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends in a real page", () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("fetch", fetchMock);
    openPage("");
    track("copy_tapped");
    vi.advanceTimersByTime(5000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
