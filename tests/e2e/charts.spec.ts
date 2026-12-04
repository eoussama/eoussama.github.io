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

    await expect(charts).toHaveCount(4);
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

  test("step through a heatmap's cells with the keys, along its rows and across them", async ({ page }) => {
    const plot = page.locator(".chart-plot").nth(3);
    const tip = plot.locator(".chart-tip p");

    await expect(plot.locator(".chart-cell")).toHaveCount(121);
    await plot.focus();
    await page.keyboard.press("Home");
    await expect(tip).toHaveText(["x₁ = 0, x₂ = 1", "1"]);
    await expect(plot.locator(".chart-cell").first()).toHaveAttribute("data-on", "");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("End");
    await expect(tip).toHaveText(["x₁ = 1, x₂ = 0.9", "0"]);
    await expect(plot.locator(".chart-cell").nth(21)).toHaveAttribute("data-on", "");
    await expect(plot.locator(".chart-cell[data-on]")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(plot.locator(".chart-tip")).toBeHidden();
    await expect(plot.locator(".chart-cell[data-on]")).toHaveCount(0);
  });

  test("read out the heatmap's cell under the pointer", async ({ page, isMobile }) => {
    test.skip(isMobile, "A phone has no pointer to hover with.");

    const plot = page.locator(".chart-plot").nth(3);

    await plot.scrollIntoViewIfNeeded();
    const box = (await plot.boundingBox())!;

    // The bottom left cell, at (0, 0).
    await page.mouse.move(box.x + 4, box.y + box.height - 4);
    await expect(plot.locator(".chart-tip p")).toHaveText(["x₁ = 0, x₂ = 0", "0"]);
    await expect(plot.locator(".chart-cell").nth(110)).toHaveAttribute("data-on", "");
  });
});

test.describe("a post's other charts", () => {
  test("stack areas, and read out each one's own value", async ({ page }) => {
    await page.goto("/p/posts/local-language-models/");

    const plot = page.locator(".chart-plot").nth(1);

    await expect(plot.locator(".chart-fill")).toHaveCount(2);
    await plot.focus();
    await page.keyboard.press("End");
    await expect(plot.locator(".chart-tip p").first()).toHaveText("K tokens in the context = 128");
    await expect(plot.locator(".chart-tip strong")).toHaveText(["4", "17.18"]);
  });

  test("run bars across, each with its value at its tip, and no readout to wait for", async ({ page }) => {
    await page.goto("/p/posts/prediction-is-compression/");

    const chart = page.locator(".prose .chart:has(.chart-rows)");

    await expect(chart.locator(".chart-row")).toHaveCount(5);
    await expect(chart.locator(".chart-value").first()).toHaveText("2.551");
    await expect(chart.locator(".chart-value").last()).toHaveText("1.021");
    await expect(chart).not.toHaveAttribute("data-chart");
    await expect(chart.locator(".chart-legend li")).toHaveText(["xz", "ts_zip"]);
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

test.describe("a chart's numbers on a phone", () => {
  test.skip(({ isMobile }) => !isMobile, "Only a narrow screen leaves a table too wide for it.");

  test("fill the column, and scroll in their box with the keys once the table has focus", async ({ page }) => {
    await page.goto("/p/posts/autocomplete-is-prediction/");

    // The heatmap's: a column for each of its eleven columns, wider than a phone.
    const numbers = page.locator(".chart-data").last();
    const box = numbers.locator(".table-box");

    await numbers.locator("summary").click();
    await numbers.locator("table").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => box.evaluate(one => [one.scrollLeft > 0, one.scrollTop > 0])).toStrictEqual([true, true]);
    expect(await box.evaluate(one => one.querySelector("table")!.offsetWidth >= one.clientWidth)).toBe(true);
  });
});
