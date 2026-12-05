/*
 * The site's icons: Lucide's (lucide.dev, ISC; credited in the README and
 * third-party-licenses.txt), from @lucide/icons, which gives each as data. Drawn here,
 * as markup, for the pages (Icon.astro), the posts' links (prose-links.ts) and the
 * scripts that draw one themselves (sheet.ts, loading.ts): each imports only the icons
 * it uses, from "@lucide/icons/icons/<name>".
 *
 * Lucide draws on a grid of 24 units, with room around each drawing. A box shows only as
 * much of it, around its middle, as that drawing needs to fill it as the site's icons
 * always have: how much is the drawing's, the same wherever it is used (SPANS). Its line
 * is as thick on screen whatever the box's size (.ic, global.css).
 */

import type { LucideIconData } from "@lucide/icons";



/** How many of the grid's 24 units a box shows across, by icon; 24 where not listed. */
const SPANS: Record<string, number> = {
  "arrow-left-right": 25.5,
  "arrow-up": 25,
  "arrow-up-right": 18.5,
  "at-sign": 25,
  "chevron-down": 15,
  "chevron-right": 20.5,
  "contrast": 24.5,
  "copy": 25.5,
  "download": 28.5,
  "globe": 26.5,
  "list-filter": 27.5,
  "moon": 23,
  "panel-right": 22,
  "rotate-ccw-clock": 25.5,
  "search": 23,
  "shuffle": 29,
  "star": 23,
  "text-align-end": 26,
  "x": 21.5,
};

export type IconOptions = {
  /** The box's width, in pixels. */
  size: number;
  /** Its height, in pixels: as tall as it is wide unless given. */
  height?: number;
  /** The line's width on screen, in pixels. */
  stroke: number;
  /** Classes beside "ic". */
  class?: string;
  /** A fill, for a drawing filled in (a star): none otherwise. */
  fill?: string;
};

/**
 * The part of the grid a box of this shape shows, around its middle.
 *
 * @param icon - The icon
 * @param width - The box's width
 * @param height - Its height
 * @returns The viewBox
 */
export function viewBox(icon: LucideIconData, width: number, height = width): string {
  const across = (icon.name && SPANS[icon.name]) || 24;
  const down = (across * height) / width;

  return `${12 - across / 2} ${12 - down / 2} ${across} ${down}`;
}

/**
 * An icon's parts, as an element's name and attributes each, Lucide's own keys left out.
 *
 * @param icon - The icon
 * @param extra - Attributes to give each part
 * @returns Its parts
 */
export function parts(icon: LucideIconData, extra: Record<string, string | number> = {}): [string, Record<string, string | number>][] {
  return icon.node.map(([tag, { key: _key, ...attrs }]) => [tag, { ...attrs, ...extra }] as [string, Record<string, string | number>]);
}

/**
 * The attributes of an icon's svg, hidden from screen readers.
 *
 * @param icon - The icon
 * @param options - Its box, line and classes
 * @returns The attributes
 */
export function svgAttributes(icon: LucideIconData, options: IconOptions): Record<string, string | number> {
  const height = options.height ?? options.size;

  return {
    "class": options.class ? `ic ${options.class}` : "ic",
    "width": options.size,
    height,
    "viewBox": viewBox(icon, options.size, height),
    "fill": options.fill ?? "none",
    "stroke": "currentColor",
    "stroke-width": options.stroke,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
  };
}

/**
 * Attributes as markup.
 *
 * @param attrs - The attributes
 * @returns Them, each with a leading space
 */
function attributes(attrs: Record<string, string | number>): string {
  return Object.entries(attrs).map(([name, value]) => ` ${name}="${String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`).join("");
}

/**
 * An icon's parts as markup, for an svg of one's own.
 *
 * @param icon - The icon
 * @param extra - Attributes to give each part
 * @returns The markup
 */
export function partsMarkup(icon: LucideIconData, extra: Record<string, string | number> = {}): string {
  return parts(icon, extra).map(([tag, attrs]) => `<${tag}${attributes(attrs)}></${tag}>`).join("");
}

/**
 * An icon as markup.
 *
 * @param icon - The icon
 * @param options - Its box, line and classes
 * @returns The svg
 */
export function svg(icon: LucideIconData, options: IconOptions): string {
  return `<svg${attributes(svgAttributes(icon, options))}>${partsMarkup(icon)}</svg>`;
}
