import { expect, test } from "./fixtures";



/*
 * A post's comic, opened full size (scripts/comic.ts), and a post's title in the header
 * once its heading has gone up under it (scripts/bar-title.ts).
 */

test("a post's comic opens over the page, as large as the window lets it be, and Escape or a click puts it back", async ({ page }) => {
  await page.goto("/p/posts/agentic-coding/");

  const link = page.locator(".comic-zoom");
  const zoom = page.locator("dialog.zoom");
  const comic = zoom.locator(".zoom-img");

  await link.scrollIntoViewIfNeeded();

  const small = (await link.locator("img").boundingBox())!;

  await link.click();
  await expect(zoom).toBeVisible();
  await expect(zoom).toHaveAttribute("aria-label", "xkcd 1319, Automation");
  // Its largest file, once it is in.
  await expect(comic).toHaveAttribute("src", /\/p\/comics\/xkcd-1319-2x\.png$/);
  await expect(zoom.locator(".zoom-cap")).toContainText("xkcd 1319, Automation");
  // As wide as the window lets it be: on a phone, about as wide as in the post already.
  expect((await comic.boundingBox())!.width).toBeGreaterThanOrEqual(small.width);

  await page.keyboard.press("Escape");
  await expect(zoom).toBeHidden();

  // A click anywhere on it, the comic included.
  await link.click();
  await expect(zoom).toBeVisible();
  await comic.click();
  await expect(zoom).toBeHidden();
});

test("a post's title shows in the header once its heading has gone up under it, and goes as it comes back", async ({ page }) => {
  await page.goto("/p/posts/agentic-coding/");

  const bar = page.locator(".bar");
  const title = page.locator(".bar-title > span");

  await expect(title).toHaveText("Coding in the era of agentic coding");
  await expect(bar).not.toHaveAttribute("data-titled");
  await expect(title).toHaveCSS("opacity", "0");

  await page.evaluate(() => scrollTo(0, 1200));
  await expect(bar).toHaveAttribute("data-titled", "");
  await expect(title).toHaveCSS("opacity", "1");

  await page.evaluate(() => scrollTo(0, 0));
  await expect(bar).not.toHaveAttribute("data-titled");
});
