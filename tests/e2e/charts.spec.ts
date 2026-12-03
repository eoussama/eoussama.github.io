import { expect, test } from "./fixtures";



test.describe("a post's charts and math", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/p/posts/autocomplete-is-prediction/");
  });

  test("render as MathML, with no TeX left over", async ({ page }) => {
    expect(await page.locator(".prose math").count()).toBeGreaterThan(20);
    await expect(page.locator(".math-block").first()).toBeVisible();
    await expect(page.locator(".prose code.language-math, .prose code.language-chart")).toHaveCount(0);
  });

  test("draw each chart, with its legend and its numbers", async ({ page }) => {
    const charts = page.locator(".prose .chart");

    await expect(charts).toHaveCount(3);
    await expect(charts.nth(1).locator(".chart-title")).toHaveText("The step jumps, the sigmoid slides");
    await expect(charts.nth(1).locator(".chart-legend li")).toHaveText(["sigmoid", "step"]);

    await charts.nth(1).locator("summary").click();
    await expect(charts.nth(1).locator(".chart-data tbody tr").first()).toContainText("sigmoid");
  });

  test("read out a line's values under the pointer", async ({ page, isMobile }) => {
    test.skip(isMobile, "A phone has no pointer to hover with.");

    const plot = page.locator(".chart-plot").nth(1);

    await plot.scrollIntoViewIfNeeded();
    const box = (await plot.boundingBox())!;

    // z = 2 sits two thirds of the way across, from -6 to 6.
    await page.mouse.move(box.x + box.width * (8 / 12), box.y + box.height / 2);
    await expect(plot.locator(".chart-tip")).toBeVisible();
    await expect(plot.locator(".chart-tip p").first()).toHaveText("z = 2");
    await expect(plot.locator(".chart-tip strong")).toHaveText(["0.8808", "1"]);

    await page.mouse.move(box.x - 40, box.y - 40);
    await expect(plot.locator(".chart-tip")).toBeHidden();
  });

  test("step through the values with the keys", async ({ page }) => {
    const plot = page.locator(".chart-plot").nth(1);

    await plot.focus();
    await page.keyboard.press("Home");
    await expect(plot.locator(".chart-tip p").first()).toHaveText("z = −6");
    await page.keyboard.press("ArrowRight");
    await expect(plot.locator(".chart-tip p").first()).toHaveText("z = −5.5");
    await page.keyboard.press("Escape");
    await expect(plot.locator(".chart-tip")).toBeHidden();
  });

  test("read out a point where it is", async ({ page }) => {
    const plot = page.locator(".chart-plot").first();

    await plot.focus();
    await page.keyboard.press("Home");
    await expect(plot.locator(".chart-tip p").first()).toHaveText("x₁ = 0, x₂ = 1");
    await expect(plot.locator(".chart-tip p").nth(1)).toHaveText("yes (1)");
  });
});

test.describe("a chart's readout on a phone", () => {
  test.skip(({ isMobile }) => !isMobile, "Only a touch screen taps.");

  test("stays after the finger lifts, and goes with a tap elsewhere", async ({ page }) => {
    await page.goto("/p/posts/autocomplete-is-prediction/");

    const plot = page.locator(".chart-plot").first();

    await plot.scrollIntoViewIfNeeded();
    const box = (await plot.boundingBox())!;

    // The point at (0, 1), on axes from -0.25 to 1.25.
    await page.touchscreen.tap(box.x + box.width * (0.25 / 1.5), box.y + box.height * (0.25 / 1.5));
    await expect(plot.locator(".chart-tip p").first()).toHaveText("x₁ = 0, x₂ = 1");
    // Still there once the tap is over.
    await page.waitForFunction(() => !document.querySelector<HTMLElement>(".chart-tip")!.hidden);
    await expect(plot.locator(".chart-tip")).toBeVisible();

    await page.locator(".prose p").first().tap();
    await expect(plot.locator(".chart-tip")).toBeHidden();
  });
});
