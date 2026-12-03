import { expect, test } from "./fixtures";



// One page of each kind, in English and in other languages, right to left included.
const PAGES = [
  "/",
  "/p/projects/",
  "/p/posts/",
  "/p/projects/patho-draft/",
  "/p/posts/autocomplete-is-prediction/",
  "/p/now/",
  "/p/cv/",
  "/p/fr/",
  "/p/ja/projects/clave/",
  "/p/ar/posts/jev/",
];

for (const path of PAGES) {
  test(`${path} opens with its heading and no errors`, async ({ page }) => {
    const response = await page.goto(path);

    expect(response?.status()).toBe(200);
    // The page's name, then the site's, in the page's language.
    await expect(page).toHaveTitle(/\S · \S/);
    await expect(page.locator("h1").first()).toBeVisible();
  });
}

test("a page that isn't there answers 404, with the site's own page", async ({ page, errors }) => {
  const response = await page.goto("/p/posts/no-such-post/");

  expect(response?.status()).toBe(404);
  await expect(page.locator("h1").first()).toBeVisible();
  // The browser reports the missing page itself; nothing else may go wrong.
  expect(errors.every(error => error.includes("404"))).toBe(true);
  errors.length = 0;
});

test("every page carries the security policy", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator("meta[http-equiv='Content-Security-Policy']")).toHaveAttribute("content", /script-src/);
});
