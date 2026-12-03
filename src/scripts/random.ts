import { loadItems } from "./lists";
import { choose, namedPages } from "./random-pick";



/*
 * A page picked at random: a project, a post or one of the site's own pages, never the
 * one already open. Its links (the footers' and the command menu's) lead to the random
 * page (RandomPage.astro), which picks one as it opens and takes its own place in the
 * history with it: that is what a new tab or a shared link gets, and a click made before
 * the lists are in. Once they are, a plain click goes straight to the page picked
 * instead: the link is pointed at it as it is clicked, and the click follows it like
 * any other link, spinner and transition included (loading.ts, vt.ts).
 *
 * The projects and posts are the lists' items, which the drawer and the menu take too
 * (lists.ts), asked for as a visitor heads for the link or opens the menu. The site's
 * own pages ride on the link itself. Without the lists, it picks among those.
 */

/** The projects' and posts' pages, once both lists are in, for a click to pick from at once. */
let listed: string[] | null = null;

/** When the lists may be asked for again, heading for a link: not more than every few seconds. */
let nextAsk = 0;

/**
 * The projects' and posts' pages, from the lists' items, which lists.ts fetches once
 * and asks for again after a failure. A list that didn't come is left out this time.
 *
 * @returns Their addresses; never a failure
 */
async function fetchListed(): Promise<string[]> {
  const results = await Promise.allSettled((["work", "writing"] as const).map(list => loadItems(list)));
  const pages = results.flatMap(result => result.status === "fulfilled"
    ? [...result.value.querySelectorAll<HTMLAnchorElement>(".dr-name")].map(link => link.getAttribute("href") ?? "")
    : []);

  if (results.every(result => result.status === "fulfilled")) {
    listed = pages;
  }

  return pages;
}

/**
 * One page at random, among the site's own pages a link names and the lists' pages
 * (random-pick.ts).
 *
 * @param from - The link, or the random page's own element, naming the site's pages
 * @param pages - The lists' pages
 * @param skip - The pages not to pick: the one open, and the one just left
 * @returns Its address, or null with nothing to pick from
 */
function pick(from: HTMLElement, pages: string[], skip: string[]): string | null {
  return choose([...namedPages(from.dataset.random), ...pages], skip, location.href);
}

/**
 * Heading for a link to a random page, or opening the command menu, which has one: the
 * lists are asked for, so that the click has them.
 *
 * @param event - The pointer over something, or focus on it
 */
function toward(event: Event) {
  if (!listed && Date.now() >= nextAsk && (event.target as Element).closest?.("a[data-random], #palette")) {
    nextAsk = Date.now() + 5000;
    void fetchListed();
  }
}

document.addEventListener("pointerover", toward, { passive: true });
document.addEventListener("focusin", toward);

// Ahead of the page's own handlers (the command menu's, which close it), and of the
// browser following the link.
document.addEventListener("click", (event) => {
  const link = (event.target as Element | null)?.closest?.<HTMLAnchorElement>("a[data-random]");

  // With a modifier key, the random page opens in a new tab or window, and picks there.
  if (!link || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return;
  }

  // The lists aren't in yet: the click follows the link to the random page, which
  // picks as it opens.
  const to = listed && pick(link, listed, [location.pathname]);

  if (to) {
    link.dataset.randomHref ??= link.getAttribute("href") ?? "";
    link.href = to;
  }
}, true);

// Come back to from the page picked: the links lead to the random page again.
addEventListener("pageshow", (event) => {
  if (!event.persisted) {
    return;
  }

  document.querySelectorAll<HTMLAnchorElement>("a[data-random-href]").forEach((link) => {
    link.href = link.dataset.randomHref ?? link.href;
    delete link.dataset.randomHref;
  });
});

// The random page: it picks one as it opens, not the page it was opened from either, and
// leaves no trace in the history.
const page = document.querySelector<HTMLElement>("[data-random-page]");

if (page) {
  const from = document.referrer ? new URL(document.referrer) : null;
  const skip = [location.pathname, ...(from?.origin === location.origin ? [from.pathname] : [])];

  void fetchListed().then((pages) => {
    const to = pick(page, pages, skip);

    if (to) {
      location.replace(to);
    }
  });
}
