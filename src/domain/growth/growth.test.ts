import { describe, expect, it } from "vitest";
import { ADMIN_COPY } from "@/content/copy/admin";
import { GROWTH_COPY, PLACEHOLDER_KEYS } from "@/content/copy/growth";
import { attributionFromParams, parseAttribution, serializeAttribution } from "./attribution";
import { parseFeedback, summariseRatings } from "./feedback";
import { inviteProgress, inviteUrl, parseInviteEvery, parseRefCode } from "./invites";
import { parseShareLinkInput, shareLinkUrl, tagFromName } from "./share-links";

describe("invites: N friends who signed up AND had a first answer scored", () => {
  it("counts a friend only once their first answer is scored, and pays one full mock per N", () => {
    expect(inviteProgress({ signedUp: 4, scored: 0, rewardsGranted: 0 }, 5)).toMatchObject({ towardNext: 0, rewardsEarned: 0, rewardsToGive: 0, stillNeeded: 5 });
    expect(inviteProgress({ signedUp: 6, scored: 4, rewardsGranted: 0 }, 5)).toMatchObject({ towardNext: 4, rewardsEarned: 0, stillNeeded: 1 });
    expect(inviteProgress({ signedUp: 6, scored: 5, rewardsGranted: 0 }, 5)).toMatchObject({ towardNext: 0, rewardsEarned: 1, rewardsToGive: 1 });
    // 12 scored friends = 2 mocks; one was given before, so one is still to give; 2 friends count toward the third.
    expect(inviteProgress({ signedUp: 12, scored: 12, rewardsGranted: 1 }, 5)).toMatchObject({ towardNext: 2, rewardsEarned: 2, rewardsToGive: 1 });
  });

  it("follows N when the owner changes it, and never pays twice", () => {
    expect(inviteProgress({ signedUp: 3, scored: 3, rewardsGranted: 0 }, 3).rewardsToGive).toBe(1);
    expect(inviteProgress({ signedUp: 3, scored: 3, rewardsGranted: 1 }, 3).rewardsToGive).toBe(0);
    // Raising N later never takes a given mock back.
    expect(inviteProgress({ signedUp: 3, scored: 3, rewardsGranted: 1 }, 10).rewardsToGive).toBe(0);
  });

  it("accepts only readable codes and sensible N", () => {
    expect(parseRefCode("ab23cd45")).toBe("ab23cd45");
    expect(parseRefCode(" AB23CD45 ")).toBe("ab23cd45");
    expect(parseRefCode("ab23cd4")).toBeNull();
    expect(parseRefCode("ab23cd4l")).toBeNull(); // 'l' is not in the alphabet
    expect(parseRefCode("ab23cd4!")).toBeNull();
    expect(parseRefCode({})).toBeNull();
    expect(parseInviteEvery("5")).toBe(5);
    expect(parseInviteEvery(0)).toBeNull();
    expect(parseInviteEvery(101)).toBeNull();
    expect(parseInviteEvery(2.5)).toBeNull();
    expect(inviteUrl("https://cefro.example/", "ab23cd45")).toBe("https://cefro.example/?ref=ab23cd45");
  });
});

describe("attribution from the address and the cookie", () => {
  it("keeps the share link, the invite code and the UTM tags", () => {
    const found = attributionFromParams(new URLSearchParams("l=ab12cd&ref=ab23cd45&utm_source=instagram&utm_medium=bio&utm_campaign=dec"));
    expect(found).toEqual({ link: "ab12cd", ref: "ab23cd45", utm: { source: "instagram", medium: "bio", campaign: "dec" } });
    expect(attributionFromParams(new URLSearchParams("page=2"))).toBeUndefined();
  });

  it("round-trips through the cookie text", () => {
    const value = { link: "ab12cd", utm: { source: "instagram" } };
    expect(parseAttribution(serializeAttribution(value))).toEqual(value);
  });

  it("cleans a cookie the visitor edited: junk, scripts and long text are dropped", () => {
    const bad = serializeAttribution({ link: "<script>", ref: "nope", utm: { source: "x".repeat(200), medium: "<b>", campaign: "ok" } } as never);
    expect(parseAttribution(bad)).toEqual({ utm: { campaign: "ok" } });
    expect(parseAttribution("not json")).toBeUndefined();
    expect(parseAttribution(undefined)).toBeUndefined();
    expect(parseAttribution(encodeURIComponent("[1,2]"))).toBeUndefined();
  });
});

describe("share links", () => {
  it("defaults the tags from the name and refuses an empty or odd one", () => {
    expect(tagFromName("Instagram bio!")).toBe("instagram-bio");
    expect(parseShareLinkInput({ name: "  Instagram   bio " })).toEqual({
      input: { name: "Instagram bio", utmSource: "instagram-bio", utmMedium: "share", utmCampaign: "invite" },
    });
    expect(parseShareLinkInput({ name: "", })).toHaveProperty("problem");
    expect(parseShareLinkInput({ name: "x".repeat(61) })).toHaveProperty("problem");
    expect(parseShareLinkInput({ name: "Ok", utmSource: "<script>" })).toHaveProperty("problem");
    expect(parseShareLinkInput(null)).toHaveProperty("problem");
  });

  it("builds the address with the link code and every UTM tag", () => {
    const url = new URL(shareLinkUrl("https://cefro.example/", { slug: "ab12cd", utmSource: "instagram", utmMedium: "share", utmCampaign: "invite" }));
    expect(url.origin).toBe("https://cefro.example");
    expect(Object.fromEntries(url.searchParams)).toEqual({ l: "ab12cd", utm_source: "instagram", utm_medium: "share", utm_campaign: "invite" });
  });
});

describe("feedback", () => {
  it("takes 0 to 10 and an optional comment", () => {
    expect(parseFeedback({ kind: "full_mock", rating: 0 })).toEqual({ kind: "full_mock", rating: 0, comment: null });
    expect(parseFeedback({ kind: "part2_lessons", rating: 10, comment: "  Yaxshi  " })).toEqual({ kind: "part2_lessons", rating: 10, comment: "Yaxshi" });
    expect(parseFeedback({ kind: "part2_lessons", rating: 10, comment: "   " })).toMatchObject({ comment: null });
    expect(parseFeedback({ kind: "full_mock", rating: 11 })).toHaveProperty("problem");
    expect(parseFeedback({ kind: "full_mock", rating: -1 })).toHaveProperty("problem");
    expect(parseFeedback({ kind: "full_mock", rating: 7.5 })).toHaveProperty("problem");
    expect(parseFeedback({ kind: "full_mock", rating: "7" })).toHaveProperty("problem");
    expect(parseFeedback({ kind: "other", rating: 7 })).toHaveProperty("problem");
    expect(parseFeedback({ kind: "full_mock", rating: 7, comment: 5 })).toHaveProperty("problem");
  });

  it("summarises ratings", () => {
    expect(summariseRatings([])).toEqual({ count: 0, average: null, high: 0, low: 0 });
    expect(summariseRatings([10, 9, 6, 0])).toEqual({ count: 4, average: 6.3, high: 2, low: 2 });
  });
});

describe("copy", () => {
  it("Umid's approved texts are not placeholders; everything else still is", () => {
    for (const key of ["honestyBody", "whyParagraphs", "feedbackPart2Question", "lessonRatingQuestion"] as const) expect(PLACEHOLDER_KEYS).not.toContain(key);
    expect(PLACEHOLDER_KEYS).toContain("inviteTitle");
    expect(GROWTH_COPY.honestyBody).toBe("CEFRO hozir bepul. Bitta iltimos: foydali bo‘lsa, do‘stingizga yuboring.");
    expect(GROWTH_COPY.whyRequests(5)[1]).toBe("Foydali bo‘lsa, do‘stlaringizga yuboring. Agar 5 ta do‘stingiz qo‘shilsa, sizga 1 ta bepul mock beramiz.");
  });

  it("writes the invite counter as 'N/5 do’st'", () => {
    expect(GROWTH_COPY.inviteCounter(2, 5)).toBe("2/5 do’st");
  });

  it("gives every admin button a plain action label (a verb first, no jargon)", () => {
    const s = ADMIN_COPY.students;
    const labels = [
      s.searchButton, s.giveMock, s.giveRetry, s.takeMock, s.takeRetry, s.makeManager, s.removeManager, s.lesson7On, s.lesson7Off,
      ADMIN_COPY.newUsers.save, ADMIN_COPY.shareLinks.create, ADMIN_COPY.shareLinks.copy, ADMIN_COPY.kill.turnOn, ADMIN_COPY.kill.turnOff,
    ];
    const verbs = /^(Search|Give|Take back|Make|Remove|Turn on|Turn off|Save|Create|Copy|Pause|Resume)\b/;
    for (const label of labels) expect(label, label).toMatch(verbs);
    // Nothing a person has to decode.
    for (const label of labels) expect(label, label).not.toMatch(/grant|submit|execute|persist|provision|mutate|toggle|apply|configure/i);
  });

  it("writes the New users defaults as sentences", () => {
    const n = ADMIN_COPY.newUsers;
    for (const sentence of [`${n.freeMocksBefore} 0 ${n.freeMocksAfter}`, `${n.freeTestsBefore} 3 ${n.freeTestsAfter}`, `${n.freeRetriesBefore} 0 ${n.freeRetriesAfter}`, `${n.inviteBefore} 5 ${n.inviteAfter}`]) {
      expect(sentence).toMatch(/\d/);
      expect(sentence.endsWith(".")).toBe(true);
    }
    expect(`${n.inviteBefore} 5 ${n.inviteAfter}`).toBe("Give 1 full mock for every 5 friends who join.");
  });
});
