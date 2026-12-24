import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CacheClient } from "./knowledge";

const MIN = 60_000;
let store: { name: string; displayName: string; expireTime: string }[];
const at = (ms: number) => new Date(Date.now() + ms).toISOString();
const caches = {
  list: vi.fn(async () => (async function* () { yield* store; })()),
  create: vi.fn(async ({ config }: { config: { displayName: string } }) => {
    const made = { name: `cachedContents/${store.length}`, displayName: config.displayName, expireTime: at(15 * MIN) };
    store.push(made);
    return { ...made, usageMetadata: { totalTokenCount: 5000 } };
  }),
  update: vi.fn(async ({ name }: { name: string }) => ({ name, expireTime: at(15 * MIN) })),
};
const client = { caches } as unknown as CacheClient;
const fresh = async () => (vi.resetModules(), import("./knowledge"));

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  store = [];
});
afterEach(() => void vi.useRealTimers());

it("is read once: the next student and another server use the same copy", async () => {
  const one = await fresh();
  expect(one.knownCopy()).toBeNull();
  expect(await Promise.all([one.keepKnowledge(client, "m", "text"), one.keepKnowledge(client, "m", "text")])).toEqual([5000, 5000]); // one request, asked by two at once
  expect(await one.keepKnowledge(client, "m", "text")).toBe(0);
  const two = await fresh();
  expect(await two.keepKnowledge(client, "m", "text")).toBe(0);
  expect(two.knownCopy()).toBe(one.knownCopy());
  expect(caches.create).toHaveBeenCalledTimes(1);
  await (await fresh()).keepKnowledge(client, "m", "a changed lesson");
  expect(caches.create).toHaveBeenCalledTimes(2);
});

it("is renewed while somebody talks, ends by itself, and is made again", async () => {
  const one = await fresh();
  await one.keepKnowledge(client, "m", "text");
  vi.advanceTimersByTime(8 * MIN);
  expect(await one.keepKnowledge(client, "m", "text")).toBe(0);
  expect(caches.update).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(16 * MIN);
  expect(one.knownCopy()).toBeNull();
  expect(await one.keepKnowledge(client, "m", "text")).toBe(5000);
});

it("a failure costs nothing but money: the answer goes without it", async () => {
  const one = await fresh();
  caches.list.mockRejectedValueOnce(new Error("down"));
  expect(await one.keepKnowledge(client, "m", "text")).toBe(0);
  expect(one.knownCopy()).toBeNull();
});
