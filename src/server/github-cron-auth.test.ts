// @vitest-environment node
import { readFileSync } from "node:fs";
import { SignJWT, generateKeyPair } from "jose";
import { beforeAll, describe, expect, it } from "vitest";
import { parse } from "yaml";
import { GITHUB_CRON_AUDIENCE, GITHUB_CRON_REPOSITORY, GITHUB_CRON_WORKFLOW, isGithubCron } from "./github-cron-auth";

const good = { repository: GITHUB_CRON_REPOSITORY, ref: "refs/heads/main", workflow_ref: GITHUB_CRON_WORKFLOW };
type Pair = Awaited<ReturnType<typeof generateKeyPair>>;
let pair: Pair;
let other: Pair;
beforeAll(async () => {
  [pair, other] = await Promise.all([generateKeyPair("RS256"), generateKeyPair("RS256")]);
});
const header = async (claims: Record<string, unknown> = good, o: { aud?: string; iss?: string; exp?: string; key?: Pair } = {}) =>
  `Bearer ${await new SignJWT(claims)
    .setProtectedHeader({ alg: "RS256" })
    .setIssuer(o.iss ?? "https://token.actions.githubusercontent.com")
    .setAudience(o.aud ?? GITHUB_CRON_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(o.exp ?? "5m")
    .sign((o.key ?? pair).privateKey)}`;
const check = async (h: string | null) => isGithubCron(h, async () => pair.publicKey);

describe("the hourly job's signed GitHub token", () => {
  it("accepts this repository's main-branch workflow only", async () => {
    expect(await check(await header())).toBe(true);
    expect(await check(await header({ ...good, repository: "someone/cefro-app" }))).toBe(false);
    expect(await check(await header({ ...good, ref: "refs/pull/1/merge" }))).toBe(false);
    expect(await check(await header({ ...good, workflow_ref: GITHUB_CRON_WORKFLOW.replace("bot-hourly", "ci") }))).toBe(false);
  });
  it("refuses a wrong audience, issuer, signature, an expired token and anything else", async () => {
    expect(await check(await header(good, { aud: "other" }))).toBe(false);
    expect(await check(await header(good, { iss: "https://example.com" }))).toBe(false);
    expect(await check(await header(good, { key: other }))).toBe(false);
    expect(await check(await header(good, { exp: "-5m" }))).toBe(false);
    for (const h of [null, "", "Bearer x", "Bearer a.b.c"]) expect(await check(h)).toBe(false);
  });
  it("matches the workflow: hourly, read-nothing token, the same audience, no secrets", () => {
    const text = readFileSync(".github/workflows/bot-hourly.yml", "utf8");
    const flow = parse(text) as { on: { schedule: { cron: string }[] }; permissions: Record<string, string> };
    expect(flow.permissions).toEqual({ "id-token": "write" });
    expect(flow.on.schedule.map((s) => s.cron)).toEqual(["7,22,37,52 4-14 * * *", "22,37,52 16 * * *", "7,22,37 17 * * *"]);
    expect(text).toContain(`audience=${GITHUB_CRON_AUDIENCE}`);
    expect(text).not.toMatch(/secrets\./);
  });
});
