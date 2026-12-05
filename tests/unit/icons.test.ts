import Check from "@lucide/icons/icons/check";
import ChevronDown from "@lucide/icons/icons/chevron-down";
import ChevronRight from "@lucide/icons/icons/chevron-right";
import Copy from "@lucide/icons/icons/copy";
import X from "@lucide/icons/icons/x";
import { describe, expect, it } from "vitest";

import { lineWidth, parts, partsMarkup, svg, svgAttributes, viewBox } from "~/lib/icons";



describe("icons", () => {
  it("shows as much of the grid as the drawing needs to fill its box, around its middle", () => {
    expect(viewBox(X, 18)).toBe("1.25 1.25 21.5 21.5");
    // A box that isn't square shows as much of the grid down as its shape asks.
    expect(viewBox(ChevronDown, 10, 6)).toBe("4.5 7.5 15 9");
    // A drawing with no crop of its own shows the whole grid.
    expect(viewBox(Check, 13)).toBe("0 0 24 24");
  });

  it("sets a line in the grid's units, as thick on screen as asked at the box's size", () => {
    // 1.5px in an 11px box showing 25.5 units.
    expect(lineWidth(Copy, 11, 1.5)).toBe(3.477);
    expect(lineWidth(Check, 24, 2)).toBe(2);
  });

  it("draws an icon, hidden from screen readers", () => {
    expect(svg(X, { size: 10, stroke: 1.5 })).toBe(
      "<svg width=\"10\" height=\"10\" viewBox=\"1.25 1.25 21.5 21.5\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"3.225\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\">"
      + "<path d=\"M18 6 6 18\"></path><path d=\"m6 6 12 12\"></path></svg>",
    );
  });

  it("gives the svg the classes asked for, and a fill where asked", () => {
    const attrs = svgAttributes(ChevronRight, { class: "lk-ic lk-page", size: 11, stroke: 1.5, fill: "currentColor" });

    expect(attrs.class).toBe("lk-ic lk-page");
    expect(attrs.fill).toBe("currentColor");
    expect(attrs.viewBox).toBe("1.75 1.75 20.5 20.5");
    expect(attrs["stroke-width"]).toBe(2.795);
  });

  it("leaves Lucide's keys out of the parts, and gives each what is asked", () => {
    expect(parts(X)).toEqual([["path", { d: "M18 6 6 18" }], ["path", { d: "m6 6 12 12" }]]);
    expect(partsMarkup(Check, { class: "ic-check", pathLength: 1 })).toBe("<path d=\"M20 6 9 17l-5-5\" class=\"ic-check\" pathLength=\"1\"></path>");
  });
});
