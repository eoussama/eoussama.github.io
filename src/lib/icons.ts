/*
 * The site's icons: Lucide's (lucide.dev, ISC; credited in the README and
 * third-party-licenses.txt), from @lucide/icons, which gives each as data. Drawn here,
 * as markup, for the pages (Icon.astro), the posts' links (prose-links.ts) and the
 * script that draws one itself (sheet.ts): each imports only the icons it uses, from
 * "@lucide/icons/icons/<name>". The loading spinner (loading.ts) takes its one path
 * straight from its data, so the script every page loads carries none of this.
 *
 * Lucide draws on a grid of 24 units, with room around each drawing. A box shows only as
 * much of it, around its middle, as that drawing needs to fill it as the site's icons
 * always have: how much is the drawing's, the same wherever it is used (SPANS). Its line
 * is given as it shows at the box's size, and set in the grid's units, so it grows with
 * the box where CSS sizes it with its text (a link's icon, .lk-ic).
 */

import type { LucideIconData } from "@lucide/icons";



/** An element's attributes. */
export type Attrs = Record<string, string | number>;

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
  /** The line's width on screen, in pixels, at the box's size. */
  stroke: number;
  /** Classes for the svg. */
  class?: string;
  /** A fill, for a drawing filled in (a star): none otherwise. */
  fill?: string;
};

/**
 * How many of the grid's units a box shows across, for an icon.
 *
 * @param icon - The icon
 * @returns The span
 */
function span(icon: LucideIconData): number {
  return (icon.name && SPANS[icon.name]) || 24;
}

/**
 * The part of the grid a box of this shape shows, around its middle.
 *
 * @param icon - The icon
 * @param width - The box's width
 * @param height - Its height
 * @returns The viewBox
 */
export function viewBox(icon: LucideIconData, width: number, height = width): string {
  const across = span(icon);
  const down = (across * height) / width;

  return `${12 - across / 2} ${12 - down / 2} ${across} ${down}`;
}

/**
 * A line's width in the grid's units, for it to show so thick in a box of this width.
 *
 * @param icon - The icon
 * @param size - The box's width, in pixels
 * @param px - The line's width on screen, in pixels
 * @returns The width, as stroke-width takes it
 */
export function lineWidth(icon: LucideIconData, size: number, px: number): number {
  return +((px * span(icon)) / size).toFixed(3);
}

/**
 * An icon's parts, as an element's name and attributes each, Lucide's own keys left out.
 *
 * @param icon - The icon
 * @param extra - Attributes to give each part
 * @returns Its parts
 */
export function parts(icon: LucideIconData, extra: Attrs = {}): [string, Attrs][] {
  return icon.node.map(([tag, { key: _key, ...attrs }]): [string, Attrs] => [tag, { ...attrs, ...extra }]);
}

/**
 * The attributes of an icon's svg, hidden from screen readers.
 *
 * @param icon - The icon
 * @param options - Its box, line and classes
 * @returns The attributes
 */
export function svgAttributes(icon: LucideIconData, options: IconOptions): Attrs {
  const height = options.height ?? options.size;

  return {
    ...(options.class && { class: options.class }),
    "width": options.size,
    height,
    "viewBox": viewBox(icon, options.size, height),
    "fill": options.fill ?? "none",
    "stroke": "currentColor",
    "stroke-width": lineWidth(icon, options.size, options.stroke),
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
function attributes(attrs: Attrs): string {
  return Object.entries(attrs).map(([name, value]) => ` ${name}="${String(value).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`).join("");
}

/**
 * An icon's parts as markup, for an svg of one's own.
 *
 * @param icon - The icon
 * @param extra - Attributes to give each part
 * @returns The markup
 */
export function partsMarkup(icon: LucideIconData, extra: Attrs = {}): string {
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
