import type { Page } from "@playwright/test";

import { expect, test } from "./fixtures";



/*
 * A list drawer's way to its list's own page, beside its close button (Drawer.astro,
 * drawer.ts), the drawer opening out into that page and the page folding back into it
 * (scripts/list-turn.ts), a list's label flying into the way back of a page reached from
 * it, and the header's controls keeping clear of that way back.
 */

/**
 * Records, on each page the tab shows from now on, the view transition it arrived by:
 * the names of what traveled once it is under way, or why there was none, and when it
 * is over.
 *
 * @param page - The tab
 * @returns Once it listens
 */
async function watchArrivals(page: Page) {
  await page.addInitScript(() => {
    addEventListener("pagereveal", (event) => {
      const vt = (event as Event & { viewTransition: ViewTransition | null }).viewTransition;
      const seen = window as unknown as { arrived?: string[] | string; landed?: boolean };

      if (!vt) {
        seen.arrived = "none";

        return;
      }

      vt.ready.then(() => {
        seen.arrived = [...new Set(document.getAnimations().map(animation => (animation.effect as KeyframeEffect).pseudoElement ?? ""))]
          .map(pseudo => /\((.+)\)/.exec(pseudo)?.[1] ?? "");
      }, (error: unknown) => {
        seen.arrived = `skipped: ${String(error)}`;
      });
      vt.finished.finally(() => {
        seen.landed = true;
      });
    });
  });
}

/**
 * What traveled on the way to the page the tab shows, once the change is over, and
 * forgotten then: asked again, it waits for the next page.
 *
 * @param page - The tab
 * @returns The names, or why there were none
 */
async function arrived(page: Page): Promise<unknown> {
  const names = await page.waitForFunction(() => (window as unknown as { arrived?: unknown }).arrived).then(handle => handle.jsonValue());

  await page.waitForFunction(() => (window as unknown as { landed?: boolean }).landed);
  await page.evaluate(() => {
    delete (window as unknown as { arrived?: unknown }).arrived;
    delete (window as unknown as { landed?: boolean }).landed;
  });

  return names;
}

/**
 * How wide the header's version menu is: not at all while the controls are at rest.
 *
 * @param page - The tab
 * @returns Its width
 */
const versionsWidth = (page: Page) => page.locator(".bar .ver-wrap").evaluate(el => el.getBoundingClientRect().width);

/**
 * Moves the pointer down onto a point of the header from above it, lingering a moment in
 * the header's top edge on the way, as a hand would.
 *
 * @param page - The tab
 * @param x - Where across
 * @param y - Where down
 * @returns Once it is there
 */
async function comeDown(page: Page, x: number, y: number) {
  await page.mouse.move(x, 8, { steps: 4 });
  await page.waitForTimeout(500);
  await page.mouse.move(x, y, { steps: 12 });
}

test("the drawer's list opens as a page of its own, searched as it was", async ({ page, isMobile }) => {
  test.skip(isMobile, "On a phone the drawer fills the window already: it has no way there.");

  await page.goto("/");
  await page.locator("a[data-drawer='writing']").first().click();

  const search = page.locator("#drawer [data-sheet='writing'] .dr-q");
  const full = page.locator("#drawer .dr-full[data-show='writing']");

  await search.fill("model");
  await expect(full).toBeVisible();
  await expect(full).toHaveAccessibleName("Open the list as a page");
  await expect(full).toHaveAttribute("href", "/p/posts/?q=model");

  const shown = await page.locator("#drawer [data-sheet='writing'] .dr-list > li:visible").count();

  await full.click();
  await expect(page).toHaveURL(/\/p\/posts\/\?q=model$/);
  await expect(page.locator(".lp-sheet .dr-q")).toHaveValue("model");
  await expect(page.locator(".lp-sheet .dr-list > li:visible")).toHaveCount(shown);
});

test("on a phone the drawer has no way to the list's page", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Only a phone's drawer fills the window.");

  await page.goto("/?list=posts");
  await expect(page.locator("html")).toHaveAttribute("data-open", "writing");
  await expect(page.locator("#drawer .dr-full[data-show='writing']")).toBeHidden();
});

test.describe("with motion", () => {
  test.use({ reducedMotion: "no-preference" });

  test("the drawer opens out into its list's page, and Back folds the page into it again", async ({ page, isMobile }) => {
    test.skip(isMobile, "On a phone the drawer fills the window already: it has no way there.");

    await watchArrivals(page);
    await page.goto("/?list=posts");

    const first = page.locator("#drawer [data-sheet='writing'] .dr-list > li").first();

    await expect(first).toBeVisible();

    // Each item travels to the same item, found by its page.
    const item = `list-i-${(await first.locator("a").first().getAttribute("href"))!.split("/").filter(Boolean).at(-1)}`;

    await page.locator("#drawer .dr-full[data-show='writing']").click();
    await expect(page).toHaveURL(/\/p\/posts\/$/);

    const out = await arrived(page);

    expect(out).toEqual(expect.arrayContaining(["list-paper", "logo", "list-label", "list-search", item]));

    await page.goBack();
    await expect(page.locator("html")).toHaveAttribute("data-open", "writing");

    // Its items too: the page handed its list to the drawer, whose own comes too late.
    const back = await arrived(page);

    expect(back).toEqual(expect.arrayContaining(["list-paper", "logo", "list-label", "list-search", item]));
    await expect(page.locator("#drawer [data-sheet='writing'] .dr-list")).toHaveCount(1);
  });

  test("on a narrower window the way home stays in reach: the header's controls open over it only when pointed at", async ({ page, isMobile }) => {
    test.skip(isMobile, "A touch screen has its controls open all the time, and the way home on a line of its own.");

    await page.setViewportSize({ width: 755, height: 700 });
    await page.goto("/");
    await page.goto("/p/posts/");

    const box = (await page.locator(".bar .crumb").boundingBox())!;
    const x = box.x + box.width * 0.75;
    const y = box.y + box.height / 2;

    // Down onto the way home from above it: nothing opens over it meanwhile.
    await page.mouse.move(x, 1);
    await comeDown(page, x, y);
    await expect.poll(() => versionsWidth(page)).toBe(0);

    await page.locator(".bar .search-btn").hover();
    await expect.poll(() => versionsWidth(page)).toBeGreaterThan(0);

    // Away into the page, then back down onto the way home, which the click follows.
    await page.mouse.move(x, 400, { steps: 4 });
    await expect.poll(() => versionsWidth(page)).toBe(0);
    await comeDown(page, x, y);
    await page.mouse.click(x, y);
    await expect.poll(() => new URL(page.url()).pathname).toBe("/");
  });

  test("a list's label flies into the way back of a page reached from it, and out again", async ({ page }) => {
    await watchArrivals(page);
    await page.goto("/p/projects/");
    await page.locator(".lp-sheet .dr-list > li a.dr-name").first().click();
    await expect(page).toHaveURL(/\/p\/projects\/[^/]+\/$/);
    expect(await arrived(page)).toContain("list-label");

    // The project's own label names one of them, the way back the list.
    await expect(page.locator("#work > a")).toHaveText("Work");
    await expect(page.locator(".bar .crumb")).toHaveText("Works");

    await page.locator(".bar .crumb").click();
    await expect(page).toHaveURL(/\/p\/projects\/$/);
    expect(await arrived(page)).toContain("list-label");
  });
});
