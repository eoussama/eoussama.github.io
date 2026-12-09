/*
 * The list drawer opening out into its list's own page (by its button beside the close
 * button, or anything else that leads there while it is open), and that page folding
 * back into the drawer, by Back. What is on the drawer's sheet goes to its place on the
 * page: the logo to the header's, the title to the page's label in the margin (named in
 * global.css), the search, the filters picked and each item in sight to the same item
 * there, while the sheet's paper spreads over the window and fades into the page's;
 * folding, the same the other way (global.css).
 *
 * Each page names its own side: the one left as it is left, the one arrived at as it is
 * first shown. So this runs from the page's head (Base.astro, lib/list-turn.ts), there
 * before the page is first shown, and, arriving by a change like this one, holds that
 * first showing until the drawer has been read, for its parts, and the page's before it,
 * to be there to name: only then, as a long page would otherwise keep its first
 * screenful waiting on the rest. The page behind the drawer keeps out of it (.vt-drawer):
 * its logo, its name and its titles would otherwise travel too, and so does anything
 * else that travels between pages (scripts/vt.ts, Base.astro).
 *
 * The side left also tells the side arrived at what its list held, through the tab's
 * storage: which items it showed, for the list's page to show the same ones before its
 * own search has run; or, folding, the page's whole list, as the drawer fetches its own
 * only once the page is shown, too late for the items to land in.
 */

type List = "work" | "writing";

/** What travels: an element, the name it travels by, and the classes its styles go by. */
type Part = [Element | null | undefined, string, string];

/** Which list a change is about, and whether this page's side of it is the drawer. */
type Side = { list: List; drawer: boolean };

type Change = Event & { viewTransition: ViewTransition | null; activation?: { entry?: { url: string } | null } | null };

const root = document.documentElement;

// Each list's own page, in the page's language, and its name in an address that opens
// the drawer on it (?list=posts).
const { pages, params } = JSON.parse(document.currentScript?.dataset.vars ?? "{}") as { pages: Record<List, string>; params: Record<List, string> };
const lists = Object.keys(pages) as List[];

/**
 * Where the page was arrived at from, where the browser says.
 *
 * @returns Its address, or nothing
 */
const cameFrom = () => (globalThis as { navigation?: { activation?: { from?: { url: string } | null } } }).navigation?.activation?.from?.url;

/**
 * This page's side of a change between it and another page, if the change is the drawer
 * turning into its list's page or back: the drawer's, with the list open here and the
 * other page that list's own; or the list's own page, with the other address opening
 * the drawer on it. The same whichever way the change goes.
 *
 * @param other - The other page's address
 * @returns This page's side, or null
 */
function sideOf(other: string | null | undefined): Side | null {
  if (!other) {
    return null;
  }

  const there = new URL(other, location.href);
  const open = root.dataset.open as List | undefined;

  if (open) {
    return there.pathname === pages[open] && !there.searchParams.has("list") ? { list: open, drawer: true } : null;
  }

  const list = lists.find(key => pages[key] === location.pathname);

  return list && there.searchParams.get("list") === params[list] ? { list, drawer: false } : null;
}

/**
 * The list's sheet on this page's side: the drawer's, or the page's own.
 *
 * @param side - This page's side
 * @returns The sheet, if it is here
 */
const sheetOf = (side: Side) => side.drawer ? document.querySelector(`#drawer [data-sheet="${side.list}"]`) : document.querySelector(".lp-sheet");

/**
 * An item, by its page: the same item in the drawer and on the list's page, whatever
 * else either shows.
 *
 * @param item - The item
 * @returns Its key
 */
const keyOf = (item: Element) => item.querySelector("a")?.getAttribute("href")?.split("/").filter(Boolean).at(-1) ?? "";

/**
 * A sheet's items that show, each found by its key.
 *
 * @param sheet - The sheet
 * @returns The items
 */
const shownIn = (sheet: Element | null | undefined) => [...sheet?.querySelectorAll<HTMLElement>(":scope > .dr-list > li") ?? []].filter(item => !item.hidden);

/**
 * A list's items in sight between two heights, the whole of their first line below the
 * first, each named by its key.
 *
 * @param sheet - The list's sheet, in the drawer or on its page
 * @param top - Where sight starts, from the window's top: under what stays at the top
 * @param bottom - Where it ends
 * @returns The items, named
 */
function itemsIn(sheet: Element | null | undefined, top: number, bottom: number): Part[] {
  return shownIn(sheet)
    .filter((item) => {
      const box = item.getBoundingClientRect();

      return box.height > 0 && box.top >= top && box.top < bottom;
    })
    .slice(0, 40)
    .map(item => [item, `list-i-${CSS.escape(keyOf(item))}`, "list-part list-text"]);
}

/**
 * What travels from this page's side: the drawer's paper, logo and title, or the page's
 * logo (its label is named in global.css); and on both, the list's search, filters
 * picked and items in sight: in the drawer those below its search, on the page those
 * below its header.
 *
 * @param side - This page's side
 * @returns The parts, named
 */
function partsOf(side: Side): Part[] {
  const drawer = side.drawer ? document.getElementById("drawer") : null;
  const sheet = sheetOf(side);
  const tools: Part[] = [
    [sheet?.querySelector(".dr-search"), "list-search", "list-part list-text"],
    [sheet?.querySelector(".dr-active:not([hidden])"), "list-chips", "list-part list-text"],
  ];

  if (!drawer) {
    const below = document.querySelector(".bar")?.getBoundingClientRect().bottom ?? 0;

    return [[document.querySelector(".bar .logo"), "logo", "list-part"], ...tools, ...itemsIn(sheet, below, innerHeight)];
  }

  return [
    [drawer, "list-paper", ""],
    [drawer.querySelector(".dr-mark"), "logo", "list-part"],
    [drawer.querySelector(`.dr-title [data-show="${side.list}"]`), "list-label", "list-part"],
    ...tools,
    ...itemsIn(sheet, sheet?.querySelector(".dr-tools")?.getBoundingClientRect().bottom ?? 0, drawer.querySelector(".dr-scroll")?.getBoundingClientRect().bottom ?? innerHeight),
  ];
}

/**
 * Names a side's parts for the change, and marks the page with its side.
 *
 * @param side - This page's side
 * @returns What takes the names and the mark back
 */
function name(side: Side): () => void {
  const named = partsOf(side).filter((part): part is [HTMLElement, string, string] => part[0] instanceof HTMLElement);

  named.forEach(([el, travels, kind]) => {
    el.style.setProperty("view-transition-name", travels);

    if (kind) {
      el.style.setProperty("view-transition-class", kind);
    }
  });
  root.classList.add(side.drawer ? "vt-drawer" : "vt-page");

  return () => {
    root.classList.remove("vt-drawer", "vt-page");
    named.forEach(([el]) => {
      el.style.removeProperty("view-transition-name");
      el.style.removeProperty("view-transition-class");
    });
  };
}

/**
 * Keeps what this side's list held for the page it leaves for, in the tab's storage:
 * which items it showed, or its whole list, with that page's address.
 *
 * @param what - "shown" or "list"
 * @param list - The list
 * @param to - The page it is for
 * @param value - What to keep
 */
function keep(what: string, list: List, to: string, value: unknown) {
  try {
    sessionStorage.setItem(`list-${what} ${list}`, JSON.stringify({ to, value }));
  }
  catch {}
}

/**
 * Takes what the side left kept for this page, once: not something kept for a change
 * that never came here, and not there for the next.
 *
 * @param what - "shown" or "list"
 * @param list - The list
 * @returns It, or null
 */
function take<T>(what: string, list: List): T | null {
  try {
    const key = `list-${what} ${list}`;
    const kept = JSON.parse(sessionStorage.getItem(key) ?? "null") as { to?: string; value?: T } | null;

    sessionStorage.removeItem(key);

    return kept?.to === location.href ? kept.value ?? null : null;
  }
  catch {
    return null;
  }
}

/**
 * The search and filters an address asks of a list, as text that compares.
 *
 * @param address - The address
 * @returns Them, sorted, without the list itself
 */
function asked(address: URL): string {
  const search = new URLSearchParams(address.search);

  search.delete("list");
  search.sort();

  return search.toString();
}

/**
 * Only a list of the site's items, as ListItems.astro makes it: its elements and their
 * attributes, nothing in it that can run, and links that lead within the site. Markup
 * added there has to be let in here too.
 *
 * @param list - The list
 * @returns Whether it is one
 */
function sound(list: Element): boolean {
  return [list, ...list.querySelectorAll("*")].every(el => /^(?:ul|li|i|span|a|bdi|wbr|svg|path)$/.test(el.localName)
    && [...el.attributes].every(attr => /^(?:class|lang|dir|hidden|href|d|fill|stroke(?:-[a-z]+)?|width|height|viewbox|xmlns|aria-hidden|data-[a-z-]+)$/i.test(attr.name)
      || (attr.name === "style" && /^(?:--i:\s*\d+;?)?$/.test(attr.value.trim())))
    && (el.localName !== "a" || (!/[\s\\]/.test(el.getAttribute("href") ?? "") && new URL(el.getAttribute("href") ?? "", location.href).origin === location.origin)));
}

/**
 * Puts the list the page folding into the drawer left for it in the drawer, where its
 * own will go, and the search it was searched with in its search; the drawer uses this
 * one where it is (sheet.ts).
 *
 * @param list - The list open in the drawer
 */
function takeOver(list: List) {
  const sheet = sheetOf({ list, drawer: true });
  const html = take<string>("list", list);

  if (!sheet || typeof html !== "string" || sheet.querySelector(":scope > .dr-list")) {
    return;
  }

  const items = new DOMParser().parseFromString(html, "text/html").querySelector(`ul[data-dr-list="${list}"]`);

  if (items && sound(items)) {
    items.setAttribute("data-early", "");
    sheet.querySelector("[data-dr-wait]")?.after(items);
    sheet.querySelector<HTMLInputElement>(".dr-q")!.value = new URLSearchParams(location.search).get("q") ?? "";
  }
}

/**
 * Shows on the list's page only the items the drawer showed, as its own search and
 * filters will once they have run: by then, the page has been shown.
 *
 * @param list - The list
 */
function showSame(list: List) {
  const shown = take<string[]>("shown", list);

  if (Array.isArray(shown)) {
    const keys = new Set(shown);

    sheetOf({ list, drawer: false })?.querySelectorAll<HTMLElement>(":scope > .dr-list > li").forEach((item) => {
      item.hidden = !keys.has(keyOf(item));
    });
  }
}

/**
 * Once the drawer's items have landed: the list put in comes in as any other from now
 * on, without making its entrance now, as it is already there.
 *
 * @param list - The list open in the drawer
 */
function landed(list: List) {
  const items = sheetOf({ list, drawer: true })?.querySelector(":scope > .dr-list[data-early]");

  items?.removeAttribute("data-early");
  items?.querySelectorAll("li").forEach(item => item.getAnimations().forEach(animation => animation.finish()));
}

// Leaving: this page names its side as it is left, and tells the page arrived at what
// its list held. A list's page hands its list over only when the drawer it folds into
// was searched and filtered the same: else that drawer is to show its own. The names
// are taken back once the change is over, or first thing if the browser puts this page
// back as it was left, before it names its side anew for the way back.
let unname: (() => void) | null = null;

function settle() {
  unname?.();
  unname = null;
}

addEventListener("pageswap", (event) => {
  const { viewTransition, activation } = event as Change;
  const to = activation?.entry?.url;
  const side = viewTransition && sideOf(to);

  if (!viewTransition || !side) {
    return;
  }

  const sheet = sheetOf(side);
  const items = sheet?.querySelector(":scope > .dr-list");

  if (side.drawer && items) {
    keep("shown", side.list, to!, shownIn(sheet).map(keyOf));
  }
  else if (items && asked(new URL(location.href)) === asked(new URL(to!))) {
    keep("list", side.list, to!, items.outerHTML);
  }

  unname = name(side);
  viewTransition.finished.finally(settle);
});

addEventListener("pageshow", (event) => {
  if (event.persisted) {
    settle();
  }
});

// Arriving: the first showing waits for the drawer to be read, and this page names its
// side as it is shown. A list's page arrived at is all there at once, for the parts to
// land in, then and after (global.css).
if (sideOf(cameFrom())) {
  const wait = document.createElement("link");

  wait.rel = "expect";
  wait.href = "#drawer";
  wait.setAttribute("blocking", "render");
  document.head.append(wait);
}

addEventListener("pagereveal", (event) => {
  const { viewTransition } = event as Change;
  const side = viewTransition && sideOf(cameFrom());

  if (!viewTransition || !side) {
    return;
  }

  if (side.drawer) {
    takeOver(side.list);
  }
  else {
    showSame(side.list);
    root.classList.add("list-opened");
  }

  const undo = name(side);

  viewTransition.finished.finally(() => {
    undo();

    if (side.drawer) {
      landed(side.list);
    }
  });
});

export {};
