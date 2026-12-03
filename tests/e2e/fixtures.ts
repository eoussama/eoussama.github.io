import type { Page } from "@playwright/test";

import { test as base, expect } from "@playwright/test";



/*
 * Every end-to-end test fails if the page reports an error: a script that threw, or
 * anything the site's security policy refused (Chromium logs those to the console).
 */

export const test = base.extend<{ errors: string[] }>({
  errors: [async ({ page }, use) => {
    const errors: string[] = [];

    page.on("pageerror", error => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") {
        errors.push(message.text());
      }
    });

    await use(errors);

    expect(errors, "errors on the page").toEqual([]);
  }, { auto: true }],
});

/**
 * Opens the command menu with its shortcut, and types into its search.
 *
 * @param page - The page
 * @param query - What to type, if anything
 * @returns Once the menu is open, and the query typed
 */
export async function openMenu(page: Page, query = ""): Promise<void> {
  await page.keyboard.press("Control+k");
  await expect(page.locator("#palette")).toHaveAttribute("open", "");

  if (query) {
    await page.keyboard.type(query);
  }
}

export { expect };
