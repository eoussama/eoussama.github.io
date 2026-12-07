import { expect, test } from "./fixtures";



/*
 * A post's code block: its language's tag, which copies its code (lib/prose-code.ts,
 * scripts/code.ts).
 */

test("a code block's tag names its language, and copies the code", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/p/posts/cuff-and-uncuff/");

  const block = page.locator(".prose .code").first();
  const button = block.locator(".code-copy");

  await expect(button).toHaveText("Pawn");
  await expect(button).toHaveAccessibleName("Copy the code (Pawn)");

  await button.click();
  await expect(button).toHaveAttribute("data-done", "");
  await expect(page.locator("[data-code-status]")).toHaveText("Code copied");
  // The code as written, whatever line breaks the system's clipboard gives it back with.
  expect((await page.evaluate(() => navigator.clipboard.readText())).replaceAll("\r\n", "\n")).toBe(await block.locator("pre").textContent());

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
  await expect(block.locator(".code-lang")).toHaveCSS("opacity", "1");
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
  // A block that scrolls is a stop for the Tab key, to scroll it with.
  await expect(block.locator("pre")).toHaveAttribute("tabindex", "0");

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
