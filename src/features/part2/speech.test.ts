import { describe, expect, it } from "vitest";
import { speechErrorOf } from "./speech";

describe("speechErrorOf (STT-1)", () => {
  it("keeps a network drop apart from 'the browser cannot check speech'", () => {
    expect(speechErrorOf("network")).toBe("network");
    expect(speechErrorOf("network")).not.toBe("unavailable");
  });
  it("still maps the permanent causes", () => {
    expect(speechErrorOf("not-allowed")).toBe("denied");
    expect(speechErrorOf("audio-capture")).toBe("no-mic");
    expect(speechErrorOf("service-not-allowed")).toBe("unavailable");
    expect(speechErrorOf("language-not-supported")).toBe("unavailable");
    expect(speechErrorOf("no-speech")).toBe("silent");
    expect(speechErrorOf(undefined)).toBe("failed");
  });
});
