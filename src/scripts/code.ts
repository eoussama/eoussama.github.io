import { tryCatch, tryCatchSync } from "@eoussama/core";

import { track } from "./analytics";



/*
 * A post's code blocks (lib/prose-code.ts). Each one's bar, which stays in sight below
 * the header while the block scrolls by, gets two buttons (PostPage.astro's template):
 *
 * - its language's tag becomes the one that copies its code. The copy icon comes in
 *   beside the language as the pointer comes over the block, or the keyboard to it, and
 *   gives way to a check once the code is copied, or a cross where it couldn't be
 *   (global.css); a screen reader hears it.
 * - a gear opens the options every block shares: long lines wrapped, as they are at
 *   first, or scrolled; line numbers, or none. They are kept for the next visit, and
 *   the page's head sets them before the first paint (Base.astro); here, they change.
 *   The browser opens and closes them (popovertarget), and puts them after their gear
 *   for the Tab key; they are placed by it here. A browser without popovers (iOS 16) has
 *   no gear, and the code wraps, as at first.
 *
 * Without the script, the tag stays a tag.
 */

const template = document.querySelector<HTMLTemplateElement>("template#code-tools");
const options = document.querySelector<HTMLElement>("#code-options");
const status = document.querySelector<HTMLElement>("[data-code-status]");
const root = document.documentElement;
const popovers = "showPopover" in HTMLElement.prototype;
/** How long the check, or the cross, stays. */
const DONE = 1600;
/**
 * Where each option is kept, as the attribute it sets on the page while it isn't as
 * at first: long lines wrapped, no line numbers.
 */
const KEYS = { wrap: "code-nowrap", lines: "code-lines" } as const;

/** A stop for the Tab key on each block that scrolls sideways, so the keyboard can scroll it. */
function tabStops() {
  const wrap = !root.hasAttribute(`data-${KEYS.wrap}`);
  const blocks = [...document.querySelectorAll<HTMLElement>(".prose .code pre")];
  // All measured, then all changed: the page laid out once.
  const scrolls = blocks.map(pre => !wrap && pre.scrollWidth > pre.clientWidth);

  blocks.forEach((pre, i) => {
    if (scrolls[i]) {
      pre.tabIndex = 0;
    }
    else {
      pre.removeAttribute("tabindex");
    }
  });
}

if (template && options && status) {
  const timers = new WeakMap<HTMLElement, number>();
  let gear: HTMLButtonElement | null = null;
  let size = { width: 0, height: 0 };
  // Whether the gear was pressed from the keyboard, which goes on into the options.
  let keyboard = false;
  // The button whose copy the status says.
  let speaker: HTMLElement | null = null;
  let frame = 0;

  // The options under their gear, or over it where there is no room under it; again
  // as the page scrolls or the window changes, which move the gear.
  const place = () => {
    const box = gear!.getBoundingClientRect();
    let top = box.bottom + 8;

    if (top + size.height > innerHeight - 8) {
      top = box.top - 8 - size.height;
    }

    options.style.top = `${Math.round(top)}px`;
    options.style.left = `${Math.round(Math.max(8, box.right - size.width))}px`;
  };

  for (const tag of document.querySelectorAll<HTMLElement>(".prose .code-bar > .code-lang")) {
    const tools = template.content.cloneNode(true) as DocumentFragment;
    const copy = tools.querySelector<HTMLButtonElement>(".code-copy")!;

    if (!popovers) {
      tools.querySelector(".code-gear")!.remove();
    }

    // Its name says what it does, and the language it copies, which it shows.
    copy.setAttribute("aria-label", `${copy.dataset.tip} (${tag.textContent})`);
    tag.setAttribute("aria-hidden", "true");
    tag.replaceWith(tools);
    copy.prepend(tag);
  }

  if (popovers) {
    tabStops();
    // Which blocks scroll changes with the window's width.
    addEventListener("resize", () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(tabStops);
    }, { passive: true });
  }
  else {
    root.removeAttribute(`data-${KEYS.wrap}`);
    root.removeAttribute(`data-${KEYS.lines}`);
  }

  // As the page has them, and from then on, as they are changed: kept for the next visit
  // where storage allows, and for this one regardless.
  for (const input of options.querySelectorAll<HTMLInputElement>("[data-code-option]")) {
    const option = input.dataset.codeOption as keyof typeof KEYS;
    const key = KEYS[option];
    const first = option === "wrap";

    input.checked = root.hasAttribute(`data-${key}`) !== first;
    input.addEventListener("change", () => {
      const changed = input.checked !== first;

      root.toggleAttribute(`data-${key}`, changed);
      tryCatchSync(() => changed ? localStorage.setItem(key, "1") : localStorage.removeItem(key));
      tabStops();
    });
  }

  document.addEventListener("click", async (event) => {
    const target = event.target as Element;
    const opener = target.closest<HTMLButtonElement>(".code-gear");

    if (opener) {
      // Open by another block's gear, the options move to this one rather than close.
      if (options.matches(":popover-open") && gear !== opener) {
        event.preventDefault();
        gear?.setAttribute("aria-expanded", "false");
        gear = opener;
        opener.setAttribute("aria-expanded", "true");
        place();

        return;
      }

      // The browser opens or closes them, once the click is through (popovertarget).
      gear = opener;
      keyboard = event.detail === 0;

      return;
    }

    const button = target.closest<HTMLButtonElement>(".code-copy");
    const pre = button?.closest(".code")?.querySelector("pre");

    if (!button || !pre) {
      return;
    }

    const [error] = await tryCatch(() => navigator.clipboard.writeText(pre.textContent ?? ""));

    button.dataset.done = error ? "failed" : "";
    status.textContent = (error ? button.dataset.failed : button.dataset.copied) ?? "";
    speaker = button;

    if (!error) {
      track("code_copy", { language: pre.dataset.language ?? "" });
    }

    clearTimeout(timers.get(button));
    timers.set(button, window.setTimeout(() => {
      button.removeAttribute("data-done");

      // Another block's copy, said since, stays said.
      if (speaker === button) {
        status.textContent = "";
      }
    }, DONE));
  });

  options.addEventListener("toggle", (event) => {
    const open = (event as ToggleEvent).newState === "open";

    gear?.setAttribute("aria-expanded", String(open));

    if (!open) {
      removeEventListener("scroll", place);
      removeEventListener("resize", place);

      return;
    }

    size = { width: options.offsetWidth, height: options.offsetHeight };
    place();
    addEventListener("scroll", place, { passive: true });
    addEventListener("resize", place, { passive: true });

    // From the keyboard, straight to the first option.
    if (keyboard) {
      options.querySelector("input")?.focus();
    }
  });
}
