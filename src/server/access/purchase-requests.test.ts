import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { openDatabase, setDbForTesting, type Db } from "@/server/db/client";
import { purchaseRequests, users } from "@/server/db/schema";
import { userCodeOf } from "@/domain/credits";
import { approvePurchaseRequest, closeOpenRequest, listPurchaseRequests, recordSiteRequest, recordTelegramRequest } from "./purchase-requests";

const STUDENT = "11111111-1111-4111-8111-111111111111";
const GUEST = "22222222-2222-4222-8222-222222222222";
const T0 = new Date("2026-12-13T10:00:00Z");
const later = (min: number) => new Date(T0.getTime() + min * 60_000);
let db: Db;

beforeEach(async () => {
  db = await openDatabase(":memory:");
  setDbForTesting(db);
  await db.insert(users).values([
    { id: STUDENT, kind: "registered", email: "aziza@example.com", name: "Aziza", createdAt: new Date("2026-12-01T00:00:00Z") },
    { id: GUEST, kind: "anonymous", createdAt: new Date("2026-12-01T00:00:00Z") },
  ]).run();
});

describe("payment requests kept in the database", () => {
  it("keeps a site tap, then the bot's Start on the same open row", async () => {
    expect(await recordSiteRequest(STUDENT, "balans", T0)).toBe(true);
    expect(await recordTelegramRequest(userCodeOf(STUDENT), "purchase", { chatId: "555", username: "aziza_uz", name: "Aziza K" }, later(1))).toBe(true);
    const [row, ...rest] = await listPurchaseRequests();
    expect(rest).toHaveLength(0);
    expect(row).toMatchObject({ email: "aziza@example.com", kind: "purchase", reason: "balans", viaSite: true, viaTelegram: true, telegramChatId: "555", telegramUsername: "aziza_uz", taps: 2, approvedAt: null });
  });

  it("ignores anonymous visitors and unknown codes", async () => {
    expect(await recordSiteRequest(GUEST, null, T0)).toBe(false);
    expect(await recordTelegramRequest("zzzzzzzz", "access", { chatId: "1", username: null, name: null }, T0)).toBe(false);
    expect(await listPurchaseRequests()).toHaveLength(0);
  });

  it("does not turn a purchase back into an access request", async () => {
    await recordSiteRequest(STUDENT, null, T0);
    await recordTelegramRequest(userCodeOf(STUDENT), "access", { chatId: "555", username: null, name: null }, later(1));
    expect((await listPurchaseRequests())[0].kind).toBe("purchase");
  });

  it("approves once from the admin page, opens the plan, and the next request is a new row", async () => {
    await recordSiteRequest(STUDENT, "balans", T0);
    const id = (await listPurchaseRequests())[0].id;
    const result = await approvePurchaseRequest(id, "owner@example.com", later(5));
    expect(result.ok).toBe(true);
    expect((await approvePurchaseRequest(id, "owner@example.com", later(6))).ok).toBe(false);
    const student = await db.select({ planUntil: users.planUntil }).from(users).where(eq(users.id, STUDENT)).get();
    expect(student?.planUntil).toBeTruthy();
    await recordSiteRequest(STUDENT, null, later(60));
    const rows = await listPurchaseRequests();
    expect(rows.map((r) => Boolean(r.approvedAt))).toEqual([false, true]);
  });

  it("closes the open request when the bot's button approves", async () => {
    await recordSiteRequest(STUDENT, null, T0);
    await closeOpenRequest(STUDENT, "telegram-bot", later(2));
    const row = await db.select().from(purchaseRequests).get();
    expect(row?.approvedBy).toBe("telegram-bot");
  });
});
