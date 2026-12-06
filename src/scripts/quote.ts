import type { TextFragment } from "~/lib/quote-link";

import { tryCatch } from "@eoussama/core";

import { askedPassage, quoteLink } from "~/lib/quote-link";

import { track } from "./analytics";
import { once } from "./once";



/*
 * The menu over selected text (Quote.astro). Once a selection in the page's own text
 * settles, a small menu shows under it: "Copy link" puts a link to the passage on the
 * clipboard, which opens the page on it, selected (lib/quote-link.ts); on a post, "Cite"
 * opens its citation's formats, each copied as it is (lib/cite.ts).
 *
 * The passage is named by Google's text fragment generator, loaded the first time the
 * menu shows. A selection outside the page's text (the header, a menu, a field) has no
 * menu. The menu keeps the selection: pressing its buttons doesn't clear it, and what it
 * copies is the selection as it was when it showed.
 *
 * Opened from such a link, the page finds the passage with the same library's matcher,
 * selects it, as it was when it was shared, and brings it into view. The menu stays
 * away from it: it shows again for what the reader selects.
 */

// Found by their classes and attributes: an id could be a heading's, made from its words.
const menu = document.querySelector<HTMLElement>(".qt");
const status = document.querySelector<HTMLElement>("[data-quote-status]");
const main = document.querySelector<HTMLElement>("main");
const linkButton = menu?.querySelector<HTMLButtonElement>("[data-quote-link]");
const citeButton = menu?.querySelector<HTMLButtonElement>("[data-quote-cite]");
const formats = menu?.querySelector<HTMLElement>(".qt-fmts");

/** How long a selection rests before the menu shows, and how long "copied" shows. */
const SETTLE = 250;
const DONE = 1600;

/** Where text is typed: a selection in it, or focus on it, is the field's own. */
const FIELDS = "input, textarea, select, [contenteditable]";

const loadGenerator = once(() => import("text-fragments-polyfill/dist/fragment-generation-utils.js").then((module) => {
  // A long page takes it longer than its own half second to make a passage unique.
  module.setTimeout(1500);

  return module;
}));

/** The selection the menu shows for, as it was then. */
let range: Range | null = null;
let pressed = false;
/** Whether the menu was pressed since it showed: the selection a press on it clears (a touch screen's does), it keeps showing for. */
let engaged = false;
/** The passage the page was opened on, selected, as long as it stays so. */
let given: Range | null = null;
let timer = 0;
let doneTimer = 0;

/**
 * Whether a node is in the page's own text: in its main content, outside a field, a
 * button and a dialog. The menu is outside the main content.
 *
 * @param node - The node
 * @returns Whether a selection may start or end in it
 */
function inText(node: Node | null): boolean {
  const element = node instanceof Element ? node : node?.parentElement;

  return !!element && !!main?.contains(element) && !element.closest(`${FIELDS}, button, dialog`);
}

/** Hides the menu, its formats folded. */
function hide() {
  if (menu && !menu.hidden) {
    menu.hidden = true;
    showFormats(false);
  }

  range = null;
  engaged = false;
}

/**
 * Opens the citation's formats, or folds them away.
 *
 * @param open - Whether they show
 */
function showFormats(open: boolean) {
  citeButton?.setAttribute("aria-expanded", String(open));

  if (formats) {
    formats.hidden = !open;
  }
}

/**
 * Sets the menu under the selection's end, centered on it and kept in the window, clear
 * of its scrollbar; above it where there is no room below. Under, as a phone's own menu
 * sits above a selection.
 */
function place() {
  if (!menu || !range) {
    return;
  }

  const { clientWidth, clientHeight } = document.documentElement;
  const rects = range.getClientRects();
  const end = rects[rects.length - 1] ?? range.getBoundingClientRect();
  const box = menu.getBoundingClientRect();
  const gap = 10;
  let top = end.bottom + gap;

  if (top + box.height > clientHeight - 8 && end.top - gap - box.height > 8) {
    top = end.top - gap - box.height;
  }

  const left = Math.min(Math.max(8, (end.left + end.right) / 2 - box.width / 2), clientWidth - box.width - 8);

  menu.style.top = `${Math.round(top + scrollY)}px`;
  menu.style.left = `${Math.round(left + scrollX)}px`;
}

/**
 * Shows the menu for the selection, or hides it where there is none in the page's text.
 * Text selected in a field is the field's own, wherever the browser says the selection
 * is (Chrome, at the field's parent).
 */
function check() {
  const selection = getSelection();

  if (!menu || !selection?.toString().trim() || document.activeElement?.matches(FIELDS) || !inText(selection.anchorNode) || !inText(selection.focusNode)) {
    given = null;

    if (!engaged) {
      hide();
    }

    return;
  }

  const at = selection.getRangeAt(0);

  // The passage the page was opened on, as it was: selected for the reader to see, not
  // to share again. Scrolling past it, on a touch screen too, keeps it so.
  if (given && !at.compareBoundaryPoints(Range.START_TO_START, given) && !at.compareBoundaryPoints(Range.END_TO_END, given)) {
    return;
  }

  given = null;
  range = at.cloneRange();
  engaged = false;
  unsay();
  showFormats(false);
  menu.hidden = false;
  place();
  loadGenerator().catch(() => {});
}

/**
 * The id of the heading a range comes after (or is in), in the page's main content.
 *
 * @param at - The range
 * @returns The id, or "" before the first
 */
function sectionOf(at: Range): string {
  const start = document.createRange();
  let id = "";

  // By where each starts, the range's start included, wherever that is (in a heading,
  // or between two blocks).
  for (const heading of main?.querySelectorAll<HTMLElement>(":is(h1, h2, h3, h4, h5, h6)[id]") ?? []) {
    start.setStart(heading, 0);

    if (start.compareBoundaryPoints(Range.START_TO_START, at) > 0) {
      break;
    }

    id = heading.id;
  }

  return id;
}

/**
 * Text, as the clipboard takes it.
 *
 * @param text - The text, or what gives it
 * @param type - Its type
 * @returns It, once it is there
 */
async function blob(text: string | Promise<string>, type: string): Promise<Blob> {
  return new Blob([await text], { type });
}

/**
 * Puts text on the clipboard, with its HTML where it has some, so a document keeps its
 * italics. Called as the button is pressed, which is what lets a page write to the
 * clipboard: text still to come (a link, while its passage is named) is written once
 * it is there, the write itself already under way.
 *
 * @param text - The text, or what gives it
 * @param html - Its HTML, or ""
 * @returns Whether it was copied
 */
async function put(text: string | Promise<string>, html = ""): Promise<boolean> {
  // Run at once, up to its first wait: the write starts before it.
  const [error] = await tryCatch(async () => {
    if (typeof text === "string" && !html) {
      return navigator.clipboard.writeText(text);
    }

    if (typeof ClipboardItem === "undefined") {
      return navigator.clipboard.writeText(await text);
    }

    return navigator.clipboard.write([new ClipboardItem({
      "text/plain": blob(text, "text/plain"),
      ...(html && { "text/html": blob(html, "text/html") }),
    })]);
  });

  return !error;
}

/** Puts the buttons' icons back, and stops what was said from putting the menu away later. */
function unsay() {
  clearTimeout(doneTimer);
  linkButton?.removeAttribute("data-done");
  citeButton?.removeAttribute("data-done");

  if (status) {
    status.textContent = "";
  }
}

/**
 * Says what was copied, with a check on the button pressed and aloud, for a moment; or
 * that it couldn't be, with a cross.
 *
 * @param button - The button
 * @param copied - Whether it was copied
 * @param done - What to say when it was
 */
function said(button: HTMLButtonElement, copied: boolean, done: string) {
  unsay();
  button.dataset.done = copied ? "" : "failed";

  if (status) {
    status.textContent = copied ? done : menu?.dataset.failed ?? "";
  }

  doneTimer = window.setTimeout(() => {
    unsay();

    // Put away once copied, but not from under the keyboard that came to it (Tab from
    // the selection): Escape, or Tab on, puts it away then.
    if (copied && !menu?.contains(document.activeElement)) {
      hide();
    }
  }, DONE);
}

/**
 * Copies a link to the passage selected: to its section alone where the passage can't
 * be named.
 *
 * @returns Once it is copied, or couldn't be
 */
async function copyLink() {
  const at = range;

  if (!at || !linkButton) {
    return;
  }

  const page = location.origin + location.pathname;
  const section = sectionOf(at);
  const link = loadGenerator()
    .then((module): TextFragment | null => {
      // It widens the range it is given to whole words: a copy, so the selection stays.
      const made = module.generateFragmentFromRange(at.cloneRange());

      return made.status === module.GenerateFragmentStatus.SUCCESS && made.fragment ? made.fragment : null;
    })
    .catch(() => null)
    .then(fragment => quoteLink(page, section, fragment));
  const copied = await put(link);

  said(linkButton, copied, menu?.dataset.linkDone ?? "");

  if (copied) {
    track("share", { method: "quote_link", content_type: citeButton ? "post" : "page", item_id: location.pathname });
  }
}

/**
 * Copies a citation.
 *
 * @param format - Its format's button
 * @returns Once it is copied, or couldn't be
 */
async function copyCitation(format: HTMLButtonElement) {
  const copied = await put(format.dataset.text ?? "", format.dataset.html ?? "");

  // The formats fold away, and the menu with them back under the selection: focus on
  // one goes back to Cite.
  if (formats?.contains(document.activeElement)) {
    citeButton?.focus();
  }

  showFormats(false);
  place();

  if (citeButton) {
    said(citeButton, copied, menu?.dataset.citeDone ?? "");
  }

  if (copied) {
    track("cite", { format: format.dataset.cite ?? "", item_id: location.pathname });
  }
}

/**
 * Selects the passage a link opened the page on, and brings it into view, clear of the
 * bar at the top (the page's scroll-padding), in the middle of the window where it
 * fits. Where it can't be found, the section the link names stands in, the browser
 * already there.
 *
 * @param asked - The passage
 * @returns Once it is selected, or can't be
 */
async function arrive(asked: TextFragment) {
  const [error, matcher] = await tryCatch(() => import("text-fragments-polyfill/text-fragment-utils"));

  if (error) {
    return;
  }

  const found = matcher.processTextFragmentDirective(asked)[0];
  const selection = getSelection();

  if (!found || !selection) {
    return;
  }

  given = found;
  selection.removeAllRanges();
  selection.addRange(found);

  // Measured once its words are set in the page's own fonts.
  await document.fonts.ready;

  const box = found.getBoundingClientRect();
  const clear = Number.parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;

  if (box.top < clear || box.bottom > innerHeight) {
    scrollBy({
      top: box.top - clear - Math.max(0, (innerHeight - clear - box.height) / 2),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
}

if (menu && main) {
  const asked = askedPassage(location.search);

  if (asked) {
    arrive(asked).catch(() => {});
  }

  document.addEventListener("selectionchange", () => {
    clearTimeout(timer);

    if (!pressed) {
      timer = window.setTimeout(check, SETTLE);
    }
  });

  // While the pointer is down, a selection is still being made: it is looked at once
  // it is let go. A press elsewhere puts the menu away.
  addEventListener("pointerdown", (event) => {
    if (menu.contains(event.target as Node)) {
      engaged = true;

      return;
    }

    pressed = true;
    hide();
  }, true);

  const released = () => {
    if (pressed) {
      pressed = false;
      clearTimeout(timer);
      timer = window.setTimeout(check, 10);
    }
  };

  addEventListener("pointerup", released, true);
  addEventListener("pointercancel", released, true);

  // Pressing a button keeps the selection, and focus where it was.
  menu.addEventListener("mousedown", event => event.preventDefault());

  document.addEventListener("focusin", (event) => {
    const target = event.target as Node;
    // Focus on the menu, or on the page's text and its links, keeps it.
    const stays = menu.contains(target) || (main.contains(target) && !(target instanceof Element && target.matches(FIELDS)));

    if (!stays) {
      hide();
    }
  });

  addEventListener("resize", () => {
    if (!menu.hidden) {
      place();
    }
  });

  addEventListener("keydown", (event) => {
    if (menu.hidden) {
      return;
    }

    if (event.key === "Escape") {
      const inside = menu.contains(document.activeElement);

      hide();

      if (inside) {
        (document.activeElement as HTMLElement | null)?.blur();
      }
    }
    // From the selected text, Tab goes to the menu, which comes last on the page; not
    // from a link or a control that has focus, whose Tab is its own.
    else if (event.key === "Tab" && !event.shiftKey && (document.activeElement === document.body || document.activeElement === main)) {
      event.preventDefault();
      linkButton?.focus();
    }
  });

  linkButton?.addEventListener("click", () => {
    copyLink();
  });

  citeButton?.addEventListener("click", () => {
    // What was said of a link copied a moment ago would put the menu away under the formats.
    unsay();
    showFormats(citeButton.getAttribute("aria-expanded") !== "true");
    place();
  });

  formats?.querySelectorAll<HTMLButtonElement>("[data-cite]").forEach((format) => {
    format.addEventListener("click", () => {
      copyCitation(format);
    });
  });
}
