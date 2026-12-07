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

test("a comic taller than the window opens no smaller than in the post, and scrolls", async ({ page, isMobile }) => {
  test.skip(isMobile, "The phone's window is the one the post's column fills already.");

  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/p/posts/langkama/");

  const link = page.locator(".comic-zoom");

  await link.scrollIntoViewIfNeeded();

  const small = (await link.locator("img").boundingBox())!;

  await link.click();

  const zoom = page.locator("dialog.zoom");

  await expect(zoom).toBeVisible();
  expect((await zoom.locator(".zoom-img").boundingBox())!.width).toBeGreaterThanOrEqual(small.width);
  expect(await zoom.evaluate(dialog => dialog.scrollHeight > dialog.clientHeight)).toBe(true);
});

test("the command menu's shortcut waits while a comic is open", async ({ page, isMobile }) => {
  test.skip(isMobile, "A phone has no keyboard shortcut.");

  await page.goto("/p/posts/agentic-coding/");
  await page.locator(".comic-zoom").click();
  await expect(page.locator("dialog.zoom")).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(page.locator("#palette")).toBeHidden();
});

test("a swipe on a touch screen sends the comic back, and a short one doesn't", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Only a touch screen swipes.");

  await page.goto("/p/posts/agentic-coding/");
  await page.locator(".comic-zoom").click();

  const zoom = page.locator("dialog.zoom");

  await expect(zoom).toBeVisible();

  // A finger down on the comic, moved by so much, and lifted.
  const swipe = (by: number) => zoom.locator(".zoom-img").evaluate((img, by) => {
    const box = img.getBoundingClientRect();
    const at = (y: number) => new Touch({ identifier: 1, target: img, clientX: box.left + box.width / 2, clientY: y });
    const start = box.top + 40;

    img.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [at(start)], changedTouches: [at(start)] }));
    img.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, touches: [at(start + by)], changedTouches: [at(start + by)] }));
    img.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [at(start + by)] }));
  }, by);

  await swipe(30);
  await expect(zoom).toBeVisible();

  await swipe(160);
  await expect(zoom).toBeHidden();
});
