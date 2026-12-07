import Check from "@lucide/icons/icons/check";
import Copy from "@lucide/icons/icons/copy";
import X from "@lucide/icons/icons/x";
import { describe, expect, it } from "vitest";

import { swapIcon } from "~/lib/icon-swap";
import { partsMarkup, svgAttributes } from "~/lib/icons";



describe("an icon that gives way once copied", () => {
  it("draws the icon, then the check and the cross that take its place, each drawn a line at a time", () => {
    const { attrs, html } = swapIcon(Copy, { class: "code-ic", size: 11, stroke: 1.5 });

    expect(attrs).toEqual(svgAttributes(Copy, { class: "code-ic", size: 11, stroke: 1.5 }));
    expect(html).toBe(`<g class="ic-swap">${partsMarkup(Copy)}</g>${partsMarkup(Check, { class: "ic-check", pathLength: 1 })}${partsMarkup(X, { class: "ic-fail", pathLength: 1 })}`);
  });
});
