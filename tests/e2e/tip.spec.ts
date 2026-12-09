import { expect, test } from "./fixtures";



/*
 * The tooltips of the controls that are only an icon (scripts/tip.ts), and the way home
 * at the top of a page, which its arrow leads into.
 */

test("a control that is only an icon names itself beside it as the pointer rests on it, and not after", async ({ page, isMobile }) => {
  test.skip(isMobile, "A phone has no pointer to rest.");

  await page.goto("/p/posts/agentic-coding/");

  const tip = page.locator(".tip");
  const logo = page.locator(".logo");

  await logo.hover();
  await expect(tip).toHaveText("Home");
  await expect(tip).toBeVisible();

  const [mark, word] = await Promise.all([logo.boundingBox(), tip.boundingBox()]);

  // Under it, centered on it.
  expect(word!.y).toBeGreaterThan(mark!.y + mark!.height);
  expect(Math.abs(word!.x + word!.width / 2 - (mark!.x + mark!.width / 2))).toBeLessThan(2);

  await page.mouse.move(600, 600);
  await expect(tip).toBeHidden();
});

test("a control that is only an icon names itself as the keyboard comes to it, and Escape puts the name away", async ({ page, isMobile }) => {
  test.skip(isMobile, "A phone has no keyboard to come to it with.");

  await page.goto("/p/posts/agentic-coding/");
  await page.keyboard.press("Tab");

  // The keyboard's first stop on the page is the logo, or the way to the content first.
  for (let tries = 0; tries < 4 && !(await page.evaluate(() => document.activeElement?.hasAttribute("data-tip"))); tries++) {
    await page.keyboard.press("Tab");
  }

  await expect(page.locator(".tip")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".tip")).toBeHidden();
});

test("the way home is pointed at from its arrow to its name, the space between included", async ({ page, isMobile }) => {
  test.skip(isMobile, "A phone has no pointer to point with.");

  await page.goto("/p/posts/agentic-coding/");

  const crumb = page.locator(".crumb");
  const box = (await crumb.boundingBox())!;
  // The name starts after the room for the arrow, inside the link.
  const name = box.x + await crumb.evaluate(el => Number.parseFloat(getComputedStyle(el).paddingInlineStart));

  // Between the arrow (22px before the name) and the name.
  await page.mouse.move(name - 8, box.y + box.height / 2);
  await expect(crumb).toHaveCSS("text-decoration-line", "underline");
});
