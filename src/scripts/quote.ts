import type { TextFragment } from "~/lib/quote-link";

import { tryCatch } from "@eoussama/core";

import { quoteLink } from "~/lib/quote-link";

import { track } from "./analytics";



/*
 * The menu over selected text (Quote.astro). Once a selection in the page's own text
 * settles, a small menu shows under it: "Copy link" puts a link to the passage on the
 * clipboard, which opens the page scrolled to it and highlighted (lib/quote-link.ts);
 * on a post, "Cite" opens its citation's formats, each copied as it is (lib/cite.ts).
 *
 * The passage is named by Google's text fragment generator, loaded the first time the
 * menu shows. A selection outside the page's text (the header, a menu, a field) has no
 * menu. The menu keeps the selection: pressing its buttons doesn't clear it, and what it
 * copies is the selection as it was when it showed.
 */

const menu = document.querySelector<HTMLElement>("#quote");
const status = document.querySelector<HTMLElement>("#quote-status");
const main = document.querySelector<HTMLElement>("main");
const linkButton = menu?.querySelector<HTMLButtonElement>("[data-quote-link]");
const citeButton = menu?.querySelector<HTMLButtonElement>("[data-quote-cite]");
const formats = menu?.querySelector<HTMLElement>("#quote-formats");

/** How long a selection rests before the menu shows, and how long "copied" shows. */
const SETTLE = 250;
const DONE = 1600;

type Generator = typeof import("text-fragments-polyfill/dist/fragment-generation-utils.js");

let generator: Promise<Generator> | null = null;
/** The selection the menu shows for, as it was then. */
let range: Range | null = null;
let pressed = false;
/** When the menu was last pressed: the selection a press on it clears, it keeps showing. */
let pressedMenuAt = 0;
let timer = 0;
let doneTimer = 0;

/**
 * Loads the generator once, and again after a failure (offline, say).
 *
 * @returns It
 */
function loadGenerator(): Promise<Generator> {
  generator ??= import("text-fragments-polyfill/dist/fragment-generation-utils.js").then((module) => {
    // A long page takes it longer than its own half second to make a passage unique.
    module.setTimeout(1500);

    return module;
  }).catch((error: unknown) => {
    generator = null;
    throw error;
  });

  return generator;
}

/**
 * Whether a node is in the page's own text: in its main content, outside a field, a
 * button, a dialog and this menu.
 *
 * @param node - The node
 * @returns Whether a selection may start or end in it
 */
function inText(node: Node | null): boolean {
  const element = node instanceof Element ? node : node?.parentElement;

  return !!element && !!main?.contains(element) && !element.closest("input, textarea, select, button, [contenteditable], dialog, .qt");
}

/** Hides the menu, its formats folded. */
function hide() {
  if (menu && !menu.hidden) {
    menu.hidden = true;
    fold();
  }

  range = null;
}

/** Folds the citation's formats away. */
function fold() {
  citeButton?.setAttribute("aria-expanded", "false");

  if (formats) {
    formats.hidden = true;
  }
}

/**
 * Sets the menu under the selection's end, centered on it and kept in the window; above
 * it where there is no room below. Under, as a phone's own menu sits above a selection.
 */
function place() {
  if (!menu || !range) {
    return;
  }

  const rects = range.getClientRects();
  const end = rects[rects.length - 1] ?? range.getBoundingClientRect();
  const box = menu.getBoundingClientRect();
  const gap = 10;
  let top = end.bottom + gap;

  if (top + box.height > innerHeight - 8 && end.top - gap - box.height > 8) {
    top = end.top - gap - box.height;
  }

  const left = Math.min(Math.max(8, (end.left + end.right) / 2 - box.width / 2), innerWidth - box.width - 8);

  menu.style.top = `${Math.round(top + scrollY)}px`;
  menu.style.left = `${Math.round(left + scrollX)}px`;
}

/** Shows the menu for the selection, or hides it where there is none in the page's text. */
function check() {
  const selection = getSelection();

  if (!menu || !selection || selection.isCollapsed || !selection.rangeCount || !selection.toString().trim() || !inText(selection.anchorNode) || !inText(selection.focusNode)) {
    // A press on the menu may clear the selection before its click: the menu stays.
    if (Date.now() - pressedMenuAt > 600) {
      hide();
    }

    return;
  }

  range = selection.getRangeAt(0).cloneRange();
  unsay();
  fold();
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
  let id = "";

  for (const heading of main?.querySelectorAll<HTMLElement>(":is(h1, h2, h3, h4, h5, h6)[id]") ?? []) {
    const where = heading.compareDocumentPosition(at.startContainer);

    if (where & Node.DOCUMENT_POSITION_FOLLOWING || where & Node.DOCUMENT_POSITION_CONTAINED_BY || heading === at.startContainer) {
      id = heading.id;
    }
  }

  return id;
}

/**
 * Puts text on the clipboard, with its HTML where it has some, so a document keeps its
 * italics.
 *
 * @param text - The text
 * @param html - Its HTML, or ""
 * @returns Whether it was copied
 */
async function put(text: string, html = ""): Promise<boolean> {
  const [error] = await tryCatch(() => (html && typeof ClipboardItem !== "undefined"
    ? navigator.clipboard.write([new ClipboardItem({
        "text/plain": new Blob([text], { type: "text/plain" }),
        "text/html": new Blob([html], { type: "text/html" }),
      })])
    : navigator.clipboard.writeText(text)));

  return !error;
}

/** Puts the buttons' words back, and stops what was said from putting the menu away later. */
function unsay() {
  clearTimeout(doneTimer);
  menu?.querySelectorAll<HTMLElement>("button > span[data-label]").forEach((label) => {
    label.textContent = label.dataset.label ?? "";
  });

  if (status) {
    status.textContent = "";
  }
}

/**
 * Says what was copied, on the button pressed and aloud, for a moment; or that it
 * couldn't be.
 *
 * @param button - The button
 * @param copied - Whether it was copied
 * @param done - What to say when it was
 */
function said(button: HTMLButtonElement, copied: boolean, done: string) {
  const label = button.querySelector<HTMLElement>("span");
  const message = copied ? done : menu?.dataset.failed ?? "";

  if (label) {
    label.dataset.label ??= label.textContent ?? "";
    label.textContent = message;
  }

  if (status) {
    status.textContent = message;
  }

  clearTimeout(doneTimer);
  doneTimer = window.setTimeout(() => {
    if (label?.dataset.label) {
      label.textContent = label.dataset.label;
    }

    if (status) {
      status.textContent = "";
    }

    if (copied) {
      hide();
    }
  }, DONE);
}

/**
 * Copies a link to the passage selected.
 *
 * @returns Once it is copied, or couldn't be
 */
async function copyLink() {
  const at = range;

  if (!at || !linkButton) {
    return;
  }

  let fragment: TextFragment | null = null;
  const [error, module] = await tryCatch(loadGenerator);

  if (!error) {
    // It widens the range it is given to whole words: a copy, so the selection stays.
    const made = module.generateFragmentFromRange(at.cloneRange());

    if (made.status === module.GenerateFragmentStatus.SUCCESS && made.fragment) {
      fragment = made.fragment;
    }
  }

  const copied = await put(quoteLink(location.origin + location.pathname, sectionOf(at), fragment));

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

  fold();

  if (citeButton) {
    said(citeButton, copied, menu?.dataset.citeDone ?? "");
  }

  if (copied) {
    track("cite", { format: format.dataset.cite ?? "", item_id: location.pathname });
  }
}

if (menu && main) {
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
      pressedMenuAt = Date.now();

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

    if (!menu.hidden && !menu.contains(target) && !(main.contains(target) && !(target instanceof HTMLElement && target.matches("input, textarea, select, [contenteditable]")))) {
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
    else if (event.key === "Tab" && !event.shiftKey && range && (document.activeElement === document.body || document.activeElement === main)) {
      event.preventDefault();
      linkButton?.focus();
    }
  });

  linkButton?.addEventListener("click", () => {
    copyLink();
  });

  citeButton?.addEventListener("click", () => {
    const open = citeButton.getAttribute("aria-expanded") !== "true";

    citeButton.setAttribute("aria-expanded", String(open));

    if (formats) {
      formats.hidden = !open;
    }

    place();
  });

  formats?.querySelectorAll<HTMLButtonElement>("[data-cite]").forEach((format) => {
    format.addEventListener("click", () => {
      copyCitation(format);
    });
  });
}
