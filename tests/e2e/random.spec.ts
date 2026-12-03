import { expect, openMenu, test } from "./fixtures";



/**
 * What a random page can be, in a language: a project, a post, or the site's own Now
 * and CV pages.
 *
 * @param lang - The language's part of the address, none for English
 * @returns The addresses it can be
 */
function somewhere(lang = ""): RegExp {
  return new RegExp(`/p/${lang}(?:projects/[\\w-]+|posts/[\\w-]+|now|cv)/$`);
}

const SOMEWHERE = somewhere();

test("the footer's Random opens another page, and Back comes home", async ({ page }) => {
  await page.goto("/p/posts/jev/");

  const random = page.locator("p.val a[data-random]");

  await random.hover();
  await random.click();
  await expect(page).toHaveURL(SOMEWHERE);
  expect(new URL(page.url()).pathname).not.toBe("/p/posts/jev/");

  await page.goBack();
  await expect(page).toHaveURL(/\/p\/posts\/jev\/$/);
  await expect(random).toHaveAttribute("href", "/p/random/");
});

test("the random page sends the visitor on, and leaves no trace in the history", async ({ page }) => {
  await page.goto("/p/now/");
  await page.goto("/p/random/");
  await expect(page).toHaveURL(SOMEWHERE);

  await page.goBack();
  await expect(page).toHaveURL(/\/p\/now\/$/);
});

test("the random page stays in its language", async ({ page }) => {
  await page.goto("/p/fr/random/");
  await expect(page).toHaveURL(somewhere("fr/"));
});

test("the command menu's Random opens another page", async ({ page }) => {
  await page.goto("/");
  await openMenu(page, "random");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(SOMEWHERE);
});
