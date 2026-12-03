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

export { expect };
