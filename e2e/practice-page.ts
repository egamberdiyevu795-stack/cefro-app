import { expect, type Page } from "@playwright/test";

/** From Mashq, opens a part's own screen (its random topic and its topic list), as a student does. Part 1.1 has no list. */
export async function openTopics(page: Page, part: "1.2" | "2" | "3"): Promise<void> {
  await page.locator(`#part-${part.replace(".", "-")}`).getByTestId("part-link").click();
  await expect(page.getByTestId("part-screen")).toHaveAttribute("data-part", part);
  await expect(page.getByTestId("task-link").first()).toBeVisible();
}
