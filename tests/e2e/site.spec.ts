import { expect, test } from "./fixtures";



test("the theme switch sets the theme, and the next page keeps it", async ({ page }) => {
  await page.goto("/");

  // At rest on a desktop, the switch shows only the theme in use; the pointer opens it.
  await page.locator(".bar .tools").hover();
  await page.locator(".bar [data-theme-pick='dark']").click();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");

  await page.goto("/p/projects/");
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");

  await page.locator(".bar .tools").hover();
  await page.locator(".bar [data-theme-pick='light']").click();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "light");
});

test("the language menu opens the same page in another language", async ({ page }) => {
  await page.goto("/p/projects/clave/");

  await page.locator("[data-menu='menu-langs']").click();
  await page.locator("#menu-langs [data-lang-link='fr']").click();
  await expect(page).toHaveURL(/\/p\/fr\/projects\/clave\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
});

test("a project lists the posts about it, and each post links back", async ({ page }) => {
  await page.goto("/p/projects/patho-draft/");

  const writing = page.locator("#writings ~ .links a");

  await expect(writing).toHaveText(["Drafting pathology reports with AI"]);
  await writing.click();
  await expect(page).toHaveURL(/\/p\/posts\/patho-draft\/$/);
  await expect(page.locator(".prose a[href$='projects/patho-draft/']").first()).toBeVisible();
});

test("the list of projects opens over the page, and searches", async ({ page, isMobile }) => {
  await page.goto("/");

  await page.locator("a[data-drawer='work']").first().click();
  await expect(page.locator("html")).toHaveAttribute("data-open", "work");

  const search = page.locator("#drawer [data-sheet='work'] .dr-q");

  if (!isMobile) {
    await expect(search).toBeFocused();
  }

  await search.fill("clave");
  await expect(page.locator("#drawer [data-sheet='work'] .dr-list > li:visible")).toHaveCount(1);

  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await expect(page.locator("html")).not.toHaveAttribute("data-open");
});

test("the keys open the shortcuts, switch the theme, and open the lists", async ({ page, isMobile }) => {
  test.skip(isMobile, "A phone has no keyboard of its own.");

  await page.goto("/");

  await page.keyboard.press("?");
  await expect(page.locator("#keys")).toHaveAttribute("open", "");
  await page.keyboard.press("Escape");
  await expect(page.locator("#keys")).not.toHaveAttribute("open");

  const mode = await page.locator("html").getAttribute("data-mode");

  await page.keyboard.press("t");
  await expect(page.locator("html")).not.toHaveAttribute("data-mode", mode!);

  await page.keyboard.press("w");
  await expect(page.locator("html")).toHaveAttribute("data-open", "writing");
});
