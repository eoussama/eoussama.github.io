import { expect, test } from "./fixtures";



test.describe("the command menu", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("opens with Ctrl K, searches, and closes with Escape", async ({ page }) => {
    const menu = page.locator("#palette");

    await page.keyboard.press("Control+k");
    await expect(menu).toHaveAttribute("open", "");
    await expect(page.locator(".ck-q")).toBeFocused();

    await page.keyboard.type("random");
    await expect(page.locator(".ck-item[aria-selected='true']")).toHaveText(/Random/);

    await page.keyboard.press("Escape");
    await expect(menu).not.toHaveAttribute("open");
  });

  test("opens from the search button too", async ({ page }) => {
    await page.locator(".search-btn").click();
    await expect(page.locator("#palette")).toHaveAttribute("open", "");
  });

  test("lists the projects and posts once they load, and opens the one chosen", async ({ page }) => {
    await page.keyboard.press("Control+k");
    await page.keyboard.type("patho draft");
    await expect(page.locator(".ck-item[aria-selected='true']")).toContainText("Patho Draft");

    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/p\/projects\/patho-draft\/$/);
  });

  test("says so when nothing matches", async ({ page }) => {
    await page.keyboard.press("Control+k");
    await page.keyboard.type("zzzzzz");
    await expect(page.locator(".ck-empty")).toContainText("zzzzzz");
  });
});
