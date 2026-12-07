import { tryCatch, tryCatchSync } from "@eoussama/core";

import { track } from "./analytics";



/*
 * A post's code blocks (lib/prose-code.ts). Each one's bar, which stays in sight below
 * the header while the block scrolls by, gets two buttons (PostPage.astro's template):
 *
 * - its language's tag becomes the one that copies its code. The language gives way to
 *   the copy icon as the pointer comes over the block, or the keyboard to the button,
 *   and the icon to a check once the code is copied, or a cross where it couldn't be
 *   (global.css); a screen reader hears it.
 * - a gear opens the options every block shares: long lines wrapped, as they are at
 *   first, or scrolled; line numbers, or none. They are kept for the next visit.
 *
 * Without the script, the tag stays a tag.
 */

const template = document.querySelector<HTMLTemplateElement>("template#code-tools");
const options = document.querySelector<HTMLElement>("#code-options");
const status = document.querySelector<HTMLElement>("[data-code-status]");
const bar = document.querySelector<HTMLElement>(".bar");
const root = document.documentElement;
/** How long the check, or the cross, stays. */
const DONE = 1600;
/** What each option is kept as, and the attribute it sets on the page where it is on. */
const OPTIONS = {
  wrap: { key: "code-nowrap", attribute: "data-code-nowrap", stored: "1", on: false },
  lines: { key: "code-lines", attribute: "data-code-lines", stored: "1", on: true },
} as const;

type Option = keyof typeof OPTIONS;

/**
 * Whether an option is on: wrapping is unless it was turned off, line numbers aren't
 * unless they were turned on.
 *
 * @param option - The option
 * @returns Whether it is on
 */
function isOn(option: Option): boolean {
  const { key, stored, on } = OPTIONS[option];
  const [, value] = tryCatchSync(() => localStorage.getItem(key));

  return (value === stored) === on;
}

/**
 * Sets the page as the options say: the attributes the stylesheet reads, and a stop
 * for the Tab key on each block that scrolls, so the keyboard can scroll it.
 */
function apply() {
  const wrap = isOn("wrap");

  root.toggleAttribute(OPTIONS.wrap.attribute, !wrap);
  root.toggleAttribute(OPTIONS.lines.attribute, isOn("lines"));

  for (const pre of document.querySelectorAll<HTMLElement>(".prose .code pre")) {
    if (wrap) {
      pre.removeAttribute("tabindex");
    }
    else {
      pre.tabIndex = 0;
    }
  }
}

if (template && options && status) {
  const timers = new WeakMap<HTMLElement, number>();
  let gear: HTMLButtonElement | null = null;
  let frame = 0;

  // The options under their gear, a frame at a time while they show: the gear stays in
  // sight as its block scrolls by, and goes with it after.
  const follow = () => {
    if (!gear || !options.matches(":popover-open")) {
      return;
    }

    const box = gear.getBoundingClientRect();

    options.style.top = `${Math.round(box.bottom + 8)}px`;
    options.style.left = `${Math.round(Math.max(8, box.right - options.offsetWidth))}px`;
    frame = requestAnimationFrame(follow);
  };

  for (const tag of document.querySelectorAll<HTMLElement>(".prose .code-bar > .code-lang")) {
    const tools = template.content.cloneNode(true) as DocumentFragment;
    const copy = tools.querySelector<HTMLButtonElement>(".code-copy")!;

    // Its name says what it does, and the language it copies, which it shows.
    copy.setAttribute("aria-label", `${copy.dataset.tip} (${tag.textContent})`);
    tag.setAttribute("aria-hidden", "true");
    tag.replaceWith(tools);
    copy.prepend(tag);
  }

  apply();

  for (const input of options.querySelectorAll<HTMLInputElement>("[data-code-option]")) {
    const option = input.dataset.codeOption as Option;
    const { key, stored, on } = OPTIONS[option];

    input.checked = isOn(option);
    input.addEventListener("change", () => {
      tryCatchSync(() => input.checked === on ? localStorage.setItem(key, stored) : localStorage.removeItem(key));
      apply();
    });
  }

  // The bars stay below the header, as long as it stays at the top: on a window too
  // short for it, it scrolls away, and so does nothing need to clear it.
  if (bar) {
    const clear = () => root.style.setProperty("--code-top", `${getComputedStyle(bar).position === "sticky" ? bar.offsetHeight : 0}px`);

    new ResizeObserver(clear).observe(bar);
    addEventListener("resize", clear, { passive: true });
  }

  document.addEventListener("click", async (event) => {
    const target = event.target as Element;

    // The options, under the gear that opened them.
    const opener = target.closest<HTMLButtonElement>(".code-gear");

    if (opener) {
      const open = options.matches(":popover-open") && gear === opener;

      options.hidePopover();

      if (!open) {
        gear = opener;
        options.showPopover();
        follow();
        opener.setAttribute("aria-expanded", "true");

        // From the keyboard, straight to the first option.
        if (event.detail === 0) {
          options.querySelector("input")?.focus();
        }
      }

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

    if (!error) {
      track("code_copy", { language: pre.dataset.language ?? "" });
    }

    clearTimeout(timers.get(button));
    timers.set(button, window.setTimeout(() => {
      button.removeAttribute("data-done");
      status.textContent = "";
    }, DONE));
  });

  options.addEventListener("toggle", (event) => {
    if ((event as ToggleEvent).newState === "closed") {
      cancelAnimationFrame(frame);
      gear?.setAttribute("aria-expanded", "false");
    }
  });

  // Escape closes them, and gives the keyboard back to their gear.
  options.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      gear?.focus();
    }
  });
}
