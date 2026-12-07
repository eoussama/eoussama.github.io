import type { LucideIconData } from "@lucide/icons";

import type { Attrs, IconOptions } from "./icons";

import Check from "@lucide/icons/icons/check";
import X from "@lucide/icons/icons/x";

import { partsMarkup, svgAttributes } from "./icons";



/*
 * A button's icon that gives way to a check once what it copies is copied, or to a
 * cross where it couldn't be: the menu over selected text's (Quote.astro) and a code
 * block's (PostPage.astro). The button says which with data-done; global.css draws the
 * swap (.ic-swap, .ic-check, .ic-fail). Apart from icons.ts, which a script on the page
 * loads too, so its check and cross are only drawn into the pages.
 */

/**
 * An icon, with the check and the cross that take its place.
 *
 * @param icon - The icon
 * @param options - Its box, line and classes
 * @returns Its svg's attributes, and what it draws
 */
export function swapIcon(icon: LucideIconData, options: IconOptions): { attrs: Attrs; html: string } {
  return {
    attrs: svgAttributes(icon, options),
    html: `<g class="ic-swap">${partsMarkup(icon)}</g>${partsMarkup(Check, { class: "ic-check", pathLength: 1 })}${partsMarkup(X, { class: "ic-fail", pathLength: 1 })}`,
  };
}
