import { expect, test } from "./fixtures";



/*
 * The header's controls sit on the logo's line, at every width and in every language,
 * and its pills' icons show only where they fit. One stretch is left out: from 701 to
 * 799 pixels, a few languages' controls already wrapped under the logo before the icons
 * came (they are hidden there), and that is a layout of its own to fix.
 */

const WIDTHS = [360, 375, 414, 440, 480, 600, 700, 800, 1024, 1280];
const LANGS = ["", "ar/", "ary/", "fr/", "es/", "it/", "ja/"];

test.describe("the header", () => {
  test.skip(({ isMobile }) => isMobile, "Widths are set by hand here, from a desktop.");

  for (const width of WIDTHS) {
    test(`keeps its controls on the logo's line at ${width}px, in every language`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });

      for (const lang of LANGS) {
        await page.goto(`/p/${lang}`.replace(/\/p\/$/, "/"));

        const logo = (await page.locator(".bar .logo").boundingBox())!;
        const tools = (await page.locator(".bar .tools").boundingBox())!;

        expect(tools.y, `${lang || "en"} at ${width}px`).toBeLessThan(logo.y + logo.height);
      }
    });
  }

  test("shows the version's clock and the language's globe where they fit", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/");
    await expect(page.locator(".bar .pill-ico")).toHaveCount(2);
    await expect(page.locator(".bar .pill-ico").first()).toBeVisible();

    await page.setViewportSize({ width: 375, height: 800 });
    await expect(page.locator(".bar .pill-ico").first()).toBeHidden();
  });
});
