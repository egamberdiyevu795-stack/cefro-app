import { beforeEach, describe, expect, it, vi } from "vitest";

const findAdmin = vi.fn();
vi.mock("@/server/access/admin", () => ({ findAdmin: () => findAdmin() }));

async function load(env?: string) {
  vi.resetModules();
  if (env === undefined) delete process.env.EXPLAIN_V2;
  else process.env.EXPLAIN_V2 = env;
  return import("./flag");
}

describe("EXPLAIN_V2", () => {
  beforeEach(() => {
    findAdmin.mockReset();
  });

  it("is on by default (7 Dec): a student and a visitor get the new screens", async () => {
    findAdmin.mockResolvedValue(null);
    const { explainV2For } = await load();
    expect(await explainV2For()).toBe(true);
  });

  it("EXPLAIN_V2=false brings back today's screens for students; the owner still previews", async () => {
    findAdmin.mockResolvedValue({ role: "manager" });
    const { explainV2For } = await load("false");
    expect(await explainV2For()).toBe(false);
    findAdmin.mockResolvedValue({ role: "owner" });
    expect(await explainV2For()).toBe(true);
    delete process.env.EXPLAIN_V2;
  });

  it("is always on in mock mode, and for the owner (to preview on production)", async () => {
    findAdmin.mockResolvedValue(null);
    const { explainV2For } = await load("false");
    expect(await explainV2For({ mock: true })).toBe(true);
    findAdmin.mockResolvedValue({ role: "owner" });
    expect(await explainV2For()).toBe(true);
  });

  it("is on for everyone when the switch is on; a typo keeps the default (on)", async () => {
    findAdmin.mockResolvedValue(null);
    expect(await (await load("true")).explainV2For()).toBe(true);
    expect(await (await load("yes")).explainV2For()).toBe(true);
    delete process.env.EXPLAIN_V2;
  });

  it("never breaks a result page: an admin lookup that throws means off", async () => {
    findAdmin.mockImplementation(() => {
      throw new Error("db");
    });
    expect(await (await load("false")).explainV2For()).toBe(false);
  });
});

describe("QUICK_WINS (nested inside EXPLAIN_V2)", () => {
  beforeEach(() => {
    findAdmin.mockReset();
    delete process.env.QUICK_WINS;
  });

  async function loadQw(env?: { qw?: string; v2?: string }) {
    vi.resetModules();
    if (env?.qw === undefined) delete process.env.QUICK_WINS;
    else process.env.QUICK_WINS = env.qw;
    if (env?.v2 === undefined) delete process.env.EXPLAIN_V2;
    else process.env.EXPLAIN_V2 = env.v2;
    return import("./flag");
  }

  it("is on by default (8 Dec) wherever EXPLAIN_V2 is; QUICK_WINS=false keeps it to mock mode and the owner", async () => {
    findAdmin.mockResolvedValue(null);
    expect(await (await loadQw()).quickWinsFor()).toBe(true);
    const { quickWinsFor } = await loadQw({ qw: "false" });
    expect(await quickWinsFor()).toBe(false);
    expect(await quickWinsFor({ mock: true })).toBe(true);
    findAdmin.mockResolvedValue({ role: "owner" });
    expect(await quickWinsFor()).toBe(true);
    findAdmin.mockResolvedValue({ role: "manager" });
    expect(await quickWinsFor()).toBe(false);
  });

  it("QUICK_WINS=true turns it on for everyone, but never without EXPLAIN_V2", async () => {
    findAdmin.mockResolvedValue(null);
    expect(await (await loadQw({ qw: "true" })).quickWinsFor()).toBe(true);
    expect(await (await loadQw({ qw: "true", v2: "false" })).quickWinsFor()).toBe(false);
    delete process.env.QUICK_WINS;
    delete process.env.EXPLAIN_V2;
  });
});

