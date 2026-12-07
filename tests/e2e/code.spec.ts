import { expect, lastCopied, stubClipboard, test } from "./fixtures";



/*
 * A post's code block: its language's tag, which copies its code (lib/prose-code.ts,
 * scripts/code.ts).
 */

test("a code block's tag names its language, and copies the code", async ({ page }) => {
  await stubClipboard(page);
  await page.goto("/p/posts/cuff-and-uncuff/");

  const block = page.locator(".prose .code").first();
  const button = block.locator(".code-copy");

  await expect(button).toHaveText("Pawn");
  await expect(button).toHaveAccessibleName("Copy the code (Pawn)");

  await button.click();
  await expect(button).toHaveAttribute("data-done", "");
  await expect(page.locator("[data-code-status]")).toHaveText("Code copied");
  expect(await lastCopied(page)).toBe(await block.locator("pre").textContent());

  // Back to its language a moment later.
  await expect(button).not.toHaveAttribute("data-done");
});

test("a code block's tag shows the copy icon beside its language while the pointer is over the block", async ({ page, isMobile }) => {
  test.skip(isMobile, "A touch screen has no pointer to hover with.");

  await page.goto("/p/posts/cuff-and-uncuff/");

  const block = page.locator(".prose .code").first();

  await block.scrollIntoViewIfNeeded();
  await expect(block.locator(".code-ic")).toHaveCSS("opacity", "0");
  await block.locator("pre").hover();
  await expect(block.locator(".code-ic")).toHaveCSS("opacity", "1");
  await expect(block.locator(".code-lang")).toBeVisible();
});

test("a code block's gear opens the options every block shares, which stay for the next visit", async ({ page, isMobile }) => {
  test.skip(isMobile, "The phone runs the same script; the desktop's pointer opens it here.");

  await page.goto("/p/posts/cuff-and-uncuff/");

  const root = page.locator("html");
  const block = page.locator(".prose .code").first();
  const gear = block.locator(".code-gear");
  const options = page.locator("#code-options");

  await block.locator("pre").hover();
  await gear.click();
  await expect(options).toBeVisible();
  await expect(gear).toHaveAttribute("aria-expanded", "true");

  await options.getByLabel("Line numbers").check();
  await expect(root).toHaveAttribute("data-code-lines", "");
  await options.getByLabel("Wrap long lines").uncheck();
  await expect(root).toHaveAttribute("data-code-nowrap", "");
  // A block that scrolls is a stop for the Tab key, to scroll it with; a short one isn't.
  await expect(page.locator(".prose .code").nth(12).locator("pre")).toHaveAttribute("tabindex", "0");
  await expect(block.locator("pre")).not.toHaveAttribute("tabindex");

  await page.keyboard.press("Escape");
  await expect(options).toBeHidden();
  await expect(gear).toBeFocused();

  await page.reload();
  await expect(root).toHaveAttribute("data-code-lines", "");
  await expect(root).toHaveAttribute("data-code-nowrap", "");
});

test("a LangKama block is tagged with its language", async ({ page }) => {
  await page.goto("/p/posts/langkama/");
  await expect(page.locator(".prose .code-copy").first()).toHaveText("LangKama");
});

test("a gear closes the options it opened, and another block's gear takes them over", async ({ page, isMobile }) => {
  test.skip(isMobile, "The desktop's pointer moves between the blocks here.");

  await page.goto("/p/posts/cuff-and-uncuff/");

  const options = page.locator("#code-options");
  const [first, second] = [page.locator(".prose .code").nth(0), page.locator(".prose .code").nth(1)];
  const [one, two] = [first.locator(".code-gear"), second.locator(".code-gear")];

  await first.locator("pre").hover();
  await one.click();
  await expect(options).toBeVisible();
  await one.click();
  await expect(options).toBeHidden();
  await expect(one).toHaveAttribute("aria-expanded", "false");

  await one.click();
  await second.locator("pre").hover();
  await two.click();
  await expect(options).toBeVisible();
  await expect(one).toHaveAttribute("aria-expanded", "false");
  await expect(two).toHaveAttribute("aria-expanded", "true");
});
