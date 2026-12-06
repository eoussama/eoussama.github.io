import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";



/*
 * The menu over selected text (scripts/quote.ts). What it copies is kept by a stand-in
 * clipboard, the same in every browser.
 */

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const copied: string[] = [];

    (window as unknown as { copied: string[] }).copied = copied;
    navigator.clipboard.writeText = async (text) => {
      copied.push(text);
    };
    navigator.clipboard.write = async ([item]) => {
      copied.push(await (await item!.getType("text/plain")).text());
    };
  });
});

/**
 * Selects the start of a paragraph of the page's text, settled first as a press would.
 *
 * @param page - The page
 * @param selector - The paragraph
 * @returns Once the selection is made
 */
async function select(page: Page, selector: string): Promise<void> {
  await page.mouse.click(2, 2);
  await page.locator(selector).first().evaluate((element) => {
    element.scrollIntoView({ block: "center" });

    const text = element.firstChild as Text;
    const range = document.createRange();

    range.setStart(text, 0);
    range.setEnd(text, Math.min(40, text.data.length));
    getSelection()?.removeAllRanges();
    getSelection()?.addRange(range);
  });
}

/**
 * What was copied last.
 *
 * @param page - The page
 * @returns It
 */
function copied(page: Page): Promise<string | undefined> {
  return page.evaluate(() => (window as unknown as { copied: string[] }).copied.at(-1));
}

/**
 * Lets the menu's wait for a selection to settle go by, for what doesn't show to be
 * known not to.
 *
 * @param page - The page
 * @returns Once it has
 */
function settled(page: Page): Promise<void> {
  return page.waitForTimeout(400);
}

test("a post's selected text copies a link to it, and the post's citation", async ({ page }) => {
  await page.goto("/p/posts/autocomplete-is-prediction/");
  await select(page, ".prose p:nth-of-type(4)");

  const menu = page.locator(".qt");

  await expect(menu).toBeVisible();
  await expect(menu.locator("[data-quote-link]")).toHaveAttribute("title", "Copy link");
  await menu.locator("[data-quote-link]").click();
  await expect(menu.locator("[data-quote-link]")).toHaveAttribute("data-done", "");
  await expect(page.locator("[data-quote-status]")).toHaveText("Link copied");

  await expect.poll(() => copied(page)).toMatch(/\/p\/posts\/autocomplete-is-prediction\/\?quote=\S+#[\w-]+$/);

  // Cite right after: the link's "copied" doesn't put the menu away under the formats.
  await menu.locator("[data-quote-cite]").click();
  await page.waitForTimeout(1800);
  await expect(menu.locator("[data-cite='apa']")).toBeVisible();
  await menu.locator("[data-cite='apa']").click();
  await expect.poll(() => copied(page)).toBe("Essamadi, O. (2023, December 17). Autocomplete is prediction. https://ouss.es/p/posts/autocomplete-is-prediction/");
});

test.describe("a link to a passage, for a visitor in another language", () => {
  test.use({ locale: "fr-FR" });

  test("stays on its page", async ({ page }) => {
    await page.goto("/p/posts/autocomplete-is-prediction/?quote=problem+is+that+counting#autocomplete-thanks-to-statistics");
    await expect(page).toHaveURL(/\/p\/posts\/autocomplete-is-prediction\/\?quote/);
    await expect.poll(() => page.evaluate(() => getSelection()?.toString())).toBe("problem is that counting");
  });
});

test.describe("a link to a passage, on a first visit with motion", () => {
  // The text rises in on a first visit, taking its words apart: not on a link to a passage.
  test.use({ reducedMotion: "no-preference" });

  test("opens the page on it, selected, its text standing still", async ({ page }) => {
    await page.goto("/p/posts/agentic-coding/?quote=any+cheaper+is+everything+around+the");
    await expect(page.locator("html")).not.toHaveAttribute("data-rv");
    await expect(page.locator(".prose .rv-w")).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => getSelection()?.toString())).toBe("any cheaper is everything around the");
    await expect.poll(() => page.evaluate(() => {
      const box = getSelection()!.getRangeAt(0).getBoundingClientRect();

      return box.top > 0 && box.bottom < innerHeight;
    })).toBe(true);
    // Selected for the reader to see, not to share again: no menu until they select.
    await settled(page);
    await expect(page.locator(".qt")).toBeHidden();
  });
});

test("a project's selected text copies a link, with no citation, and the header's has no menu", async ({ page }) => {
  await page.goto("/p/projects/nitfree/");
  await select(page, ".lead");
  await expect(page.locator(".qt")).toBeVisible();
  await expect(page.locator("[data-quote-cite]")).toHaveCount(0);

  await select(page, ".crumb");
  await settled(page);
  await expect(page.locator(".qt")).toBeHidden();
});

test("text selected in a list's search has no menu", async ({ page }) => {
  await page.goto("/p/posts/");

  const search = page.locator("main .dr-q");

  await search.fill("agent");
  await search.selectText();
  await settled(page);
  await expect(page.locator(".qt")).toBeHidden();
});
