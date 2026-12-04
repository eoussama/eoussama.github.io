import type { AstroIntegration } from "astro";

import type { Bars, Bin, Chart, Series } from "../scripts/chart-data";
import type { Element, Node } from "./satteri";

import { parse } from "yaml";

import { fraction, middle, minus, num, SIZE } from "../scripts/chart-data";
import { classes, h, satteri } from "./satteri";



/*
 * Charts in posts, written as data in a fenced block:
 *
 *   ```chart
 *   title: The step jumps, the sigmoid slides
 *   x: { label: z }
 *   y: { label: output, min: 0, max: 1 }
 *   series:
 *     - name: sigmoid
 *       points: [[-6, 0.0025], [-4, 0.018], [-2, 0.12], [0, 0.5], ...]
 *     - name: step
 *       points: [[-6, 0], [0, 0], [0, 1], [6, 1]]
 *   ```
 *
 * On a pair of number axes, never two y-scales, each series is a line (`kind: line`, the
 * default), points (`kind: points`) or an area (`kind: area`), the space under a line
 * washed in its color; areas may stack (`stacked: true`), each on the ones before it.
 *
 * A bar chart names its `categories`, and each series has a value for each, from 0 up
 * (`values`); its bars stand side by side, or stack (`stacked: true`), up from the
 * bottom, or across from the side (`horizontal: true`), each with its value at its tip.
 *
 * A histogram gives its `bins`, each `[from, to, count]` and from where the last one
 * ends, along a number axis, with the counts up the side.
 *
 * A heatmap names its `rows`, top to bottom, and its `columns`, and has a value in each
 * of its `cells`, row by row; each cell is shaded from the page's color, at the bottom
 * of its `range` (the cells' own, unless it gives one), to the palette's first, at the
 * top.
 *
 * At most three series, each in its place in the palette's fixed order (global.css),
 * named in a legend from two on, and labeled at a line's end where the ends don't crowd
 * each other. A number axis takes its range and ticks from the data, rounded out to
 * clean steps up the side, unless the chart gives its own.
 *
 * Drawn as the site is built, into the page: lines, points and areas are an SVG
 * stretched to the plot's box, with strokes that keep their width; bars and cells are
 * boxes laid over it, so they keep their width and their rounded ends; and every word
 * is HTML, so the text keeps the page's font and size at any width. Nothing in it is a
 * style or a script for the site's security policy to allow. The hover readout is a
 * small script's (scripts/charts.ts), and every value is in the table under the chart
 * too. A chart that doesn't read right, or says what it doesn't take, fails the build.
 */

type Context = { textContent: (node: Node) => string };

type Axis = { label?: string; min?: number; max?: number; ticks?: number[] };
type Scale = { min: number; max: number; ticks: number[] };

type Shared = { title: string; x?: Axis; y?: Axis; aspect?: number };
type Spec
  = | Shared & { form: "xy"; stacked: boolean; series: Series[] }
    | Shared & { form: "bars"; stacked: boolean; horizontal: boolean; categories: string[]; series: Bars[] }
    | Shared & { form: "histogram"; bins: Bin[] }
    | Shared & { form: "heatmap"; rows: string[]; columns: string[]; cells: number[][]; range: [number, number] };
type Form = Spec["form"];

/** The palette's slots, each validated against the others in both themes (global.css). */
const MAX_SERIES = 3;
/** A bar chart's categories, at most: past this, a table says it better. */
const MAX_CATEGORIES = 12;
/** A heatmap's rows, and its columns, at most. */
const MAX_CELLS = 24;
/**
 * A heatmap's row or column names along its side, at most; past this, every second one,
 * or third, or more, evenly spaced from the first.
 */
const MAX_NAMES = 8;

/** What every form of chart takes. */
const SHARED = ["title", "x", "y", "aspect"];

/** What each form of chart takes. */
const KEYS: Record<Form, string[]> = {
  xy: [...SHARED, "series", "stacked"],
  bars: [...SHARED, "categories", "series", "stacked", "horizontal"],
  histogram: [...SHARED, "bins"],
  heatmap: [...SHARED, "rows", "columns", "cells", "range"],
};

/** What a series takes, in each form of chart that has them. */
const SERIES_KEYS = { xy: ["name", "kind", "points"], bars: ["name", "values"] };

/** What an axis takes. */
const AXIS_KEYS = ["label", "min", "max", "ticks"];

/** Each form, as an error names it. */
const NAMES: Record<Form, string> = { xy: "chart", bars: "bar chart", histogram: "histogram", heatmap: "heatmap" };

/**
 * A coordinate, rounded to what the SVG needs.
 *
 * @param n - The coordinate
 * @returns It, to two decimals
 */
function round(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * A number with the dust of floating point wiped off: 0.30000000000000004 is 0.3.
 *
 * @param n - The number
 * @returns It, to twelve significant digits
 */
function snap(n: number): number {
  return Number(n.toPrecision(12));
}

/**
 * Stops the build with what is wrong with a chart.
 *
 * @param title - The chart's title, if it has one yet
 * @param message - What is wrong
 */
function fail(title: string, message: string): never {
  throw new Error(`prose-charts: ${title ? `"${title}": ` : ""}${message}`);
}

/**
 * Words joined as a list is read: "a, b and c".
 *
 * @param words - The words, two at least
 * @returns The list
 */
function list(words: string[]): string {
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/**
 * Checks that a chart, or a part of one, says nothing it doesn't take: a key misspelled,
 * or a comma left unquoted in braces, which ends a value there and makes the rest a key
 * of its own, fails rather than goes unread.
 *
 * @param title - The chart's title
 * @param given - What the chart says
 * @param keys - What it takes
 * @param what - What it is, as an error names it
 */
function only(title: string, given: object, keys: string[], what: string): void {
  const extra = Object.keys(given).find(key => !keys.includes(key));

  if (extra !== undefined) {
    fail(title, `${what} takes no "${extra}", only ${list(keys)}.`);
  }
}

/**
 * Whether a value is a number the chart can draw.
 *
 * @param n - The value
 * @returns True for a finite number
 */
function finite(n: unknown): n is number {
  return Number.isFinite(n);
}

/**
 * Whether a value is a point, or a range: two numbers.
 *
 * @param point - The value
 * @returns True for a pair of finite numbers
 */
function isPair(point: unknown): point is [number, number] {
  return Array.isArray(point) && point.length === 2 && point.every(finite);
}

/**
 * Whether a value is an axis: a label, and numbers for its min, its max and its ticks.
 *
 * @param axis - The value
 * @returns True when it reads as one
 */
function isAxis(axis: Axis): boolean {
  return typeof axis === "object" && axis !== null && !Array.isArray(axis)
    && (axis.label === undefined || typeof axis.label === "string")
    && [axis.min, axis.max].every(n => n === undefined || finite(n))
    && (axis.ticks === undefined || (Array.isArray(axis.ticks) && axis.ticks.every(finite)));
}

/**
 * An axis's name, as the chart writes it.
 *
 * @param axis - The axis
 * @returns Its label, trimmed, or nothing
 */
function label(axis: Axis | undefined): string {
  return axis?.label?.trim() ?? "";
}

/**
 * A list of names, as categories, rows and columns are given: words, or numbers, which
 * reach it as they are written (read).
 *
 * @param given - What the chart gives
 * @param most - How many it may have
 * @returns The names, or null when they aren't one to that many
 */
function names(given: unknown, most: number): string[] | null {
  const read = Array.isArray(given) && given.length <= most
    ? given.map(name => (typeof name === "string" ? name.trim() : ""))
    : [];

  return read.length && read.every(Boolean) ? read : null;
}

/**
 * Reads a chart's series: one to three, each named, each saying nothing its form's
 * series don't take.
 *
 * @param raw - The chart, as its YAML reads
 * @param title - Its title
 * @param form - Its form
 * @returns The series, each as its YAML reads, its name trimmed
 */
function seriesOf(raw: Record<string, unknown>, title: string, form: keyof typeof SERIES_KEYS): (Record<string, unknown> & { name: string })[] {
  const { series } = raw;

  if (!Array.isArray(series) || series.length === 0 || series.length > MAX_SERIES) {
    fail(title, `a ${NAMES[form]} has one to ${MAX_SERIES} series.`);
  }

  return series.map((one: unknown, i) => {
    const name = (one as { name?: unknown } | null)?.name;

    if (typeof name !== "string" || !name.trim()) {
      fail(title, `series ${i + 1} needs a name.`);
    }

    only(title, one as object, SERIES_KEYS[form], `"${name.trim()}"`);

    return { ...one as Record<string, unknown>, name: name.trim() };
  });
}

/**
 * Reads the series of a chart on number axes.
 *
 * @param raw - The chart, as its YAML reads
 * @param title - Its title
 * @param stacked - Whether its areas stack
 * @returns Its series
 */
function readXY(raw: Record<string, unknown>, title: string, stacked: boolean): Series[] {
  const series = seriesOf(raw, title, "xy").map(({ name, kind = "line", points }) => {
    if (kind !== "line" && kind !== "points" && kind !== "area") {
      fail(title, `"${name}" is a line, points or an area, not ${String(kind)}.`);
    }

    if (!Array.isArray(points) || points.length < (kind === "points" ? 1 : 2) || !points.every(isPair)) {
      fail(title, `"${name}" needs its points as [x, y] pairs of numbers, two at least for a line or an area.`);
    }

    return { name, kind, points } as Series;
  });

  if (stacked && !series.every(one => one.kind === "area")) {
    fail(title, "only areas stack, so every series of a stacked chart is one.");
  }

  if (stacked && !series.every(one => one.points.length === series[0]!.points.length && one.points.every((p, j) => p[0] === series[0]!.points[j]![0]))) {
    fail(title, "stacked areas need their points at the same places across, in the same order.");
  }

  return series;
}

/**
 * Reads a bar chart's categories and series.
 *
 * @param raw - The chart, as its YAML reads
 * @param title - Its title
 * @returns Its categories, and its series
 */
function readBars(raw: Record<string, unknown>, title: string): { categories: string[]; series: Bars[] } {
  const categories = names(raw.categories, MAX_CATEGORIES);

  if (!categories) {
    fail(title, `its categories are one to ${MAX_CATEGORIES} names.`);
  }

  const series = seriesOf(raw, title, "bars").map(({ name, values }) => {
    if (!Array.isArray(values) || values.length !== categories.length || !values.every(value => finite(value) && value >= 0)) {
      fail(title, `"${name}" needs a value for each category, a number from 0 up.`);
    }

    return { name, values: values as number[] };
  });

  return { categories, series };
}

/**
 * Reads a histogram's bins.
 *
 * @param raw - The chart, as its YAML reads
 * @param title - Its title
 * @returns Its bins
 */
function readHistogram(raw: Record<string, unknown>, title: string): Bin[] {
  const { bins } = raw;
  const bin = (one: unknown, j: number, all: Bin[]) => Array.isArray(one) && one.length === 3 && one.every(finite)
    && one[0] < one[1] && one[2] >= 0 && (j === 0 || one[0] === all[j - 1]![1]);

  if (!Array.isArray(bins) || bins.length === 0 || !bins.every(bin)) {
    fail(title, "its bins are [from, to, count], each from where the last one ends, its count from 0 up.");
  }

  return bins;
}

/**
 * Reads a heatmap's rows, columns and cells, and the range they are shaded over.
 *
 * @param raw - The chart, as its YAML reads
 * @param title - Its title
 * @returns Them
 */
function readHeatmap(raw: Record<string, unknown>, title: string): { rows: string[]; columns: string[]; cells: number[][]; range: [number, number] } {
  const rows = names(raw.rows, MAX_CELLS);
  const columns = names(raw.columns, MAX_CELLS);

  if (!rows || !columns) {
    fail(title, `its rows and its columns are one to ${MAX_CELLS} names each.`);
  }

  const cells = raw.cells as number[][];

  if (!Array.isArray(cells) || cells.length !== rows.length || !cells.every(row => Array.isArray(row) && row.length === columns.length && row.every(finite))) {
    fail(title, "its cells are a row of numbers for each of its rows, a number for each of its columns.");
  }

  const values = cells.flat();
  // Its cells' own unless it gives one; one left empty is no range, and fails.
  const range = (raw.range === undefined ? [Math.min(...values), Math.max(...values)] : raw.range) as [number, number];

  if (raw.range === undefined && range[0] === range[1]) {
    fail(title, "its cells are all one value, so it needs a range to shade them over.");
  }

  if (!isPair(range) || !(range[0] < range[1]) || !values.every(value => value >= range[0] && value <= range[1])) {
    fail(title, "its range is [min, max], with every cell inside it.");
  }

  return { rows, columns, cells, range };
}

/**
 * Reads a chart's block, and checks it is one. Its form is told by what it gives:
 * cells, categories, bins, or else series on number axes.
 *
 * @param source - The block's text
 * @returns The chart
 */
function read(source: string): Spec {
  let raw: Record<string, unknown>;

  try {
    raw = parse(source) as Record<string, unknown>;
  }
  catch (error) {
    fail("", `its YAML doesn't read: ${(error as Error).message}`);
  }

  const title = typeof raw?.title === "string" ? raw.title.trim() : "";

  if (!title) {
    fail("", "a chart needs a title, which its caption and its name for screen readers are.");
  }

  // A name written as a number, a category's, a row's, a column's or a series', reads
  // as it is written, 3.10 not 3.1, with a true minus sign: the YAML read again, every
  // value as its text.
  const written = parse(source, { schema: "failsafe" }) as Record<string, unknown[]>;
  const asWritten = (name: unknown, text: unknown) => (finite(name) ? minus(text as string) : name);

  for (const key of ["categories", "rows", "columns"]) {
    const given = raw[key];

    if (Array.isArray(given)) {
      raw[key] = given.map((name: unknown, i) => asWritten(name, written[key]![i]));
    }
  }

  if (Array.isArray(raw.series)) {
    raw.series = raw.series.map((one: unknown, i) => {
      const name = (one as { name?: unknown } | null)?.name;

      return finite(name) ? { ...one as object, name: minus((written.series![i] as { name: string }).name) } : one;
    });
  }

  const form: Form = "cells" in raw ? "heatmap" : "categories" in raw ? "bars" : "bins" in raw ? "histogram" : "xy";

  only(title, raw, KEYS[form], `a ${NAMES[form]}`);

  const axes = { x: raw.x as Axis | undefined, y: raw.y as Axis | undefined };

  (["x", "y"] as const).forEach((key) => {
    const axis = axes[key];

    if (axis !== undefined && !isAxis(axis)) {
      fail(title, `its ${key} axis takes a label, a min, a max and ticks, all but the label numbers.`);
    }

    if (axis !== undefined) {
      only(title, axis, AXIS_KEYS, `its ${key} axis`);
    }
  });

  if (raw.aspect !== undefined && !(finite(raw.aspect) && raw.aspect > 0)) {
    fail(title, "its aspect is its width over its height, a number above 0.");
  }

  const flag = (key: string) => {
    if (raw[key] !== undefined && typeof raw[key] !== "boolean") {
      fail(title, `its ${key} is true or false.`);
    }

    return raw[key] === true;
  };
  const shared = { title, ...axes, aspect: raw.aspect as number | undefined };

  switch (form) {
    case "xy": {
      const stacked = flag("stacked");

      return { ...shared, form, stacked, series: readXY(raw, title, stacked) };
    }

    case "bars": {
      const horizontal = flag("horizontal");
      const spec = { ...shared, form, stacked: flag("stacked"), horizontal, ...readBars(raw, title) };

      labelOnly(spec, horizontal ? "y" : "x", "categories'");
      checkBars(spec, horizontal ? "x" : "y");

      // Across, nothing is drawn of either: the values are at the bars' tips, and the
      // rows are as tall as their bars.
      if (horizontal && (spec.x?.ticks !== undefined || spec.aspect !== undefined)) {
        fail(title, "bars across take no ticks and no aspect: each has its value at its tip, and each row is as tall as its bars.");
      }

      return spec;
    }

    case "histogram": {
      const spec = { ...shared, form, bins: readHistogram(raw, title) };
      const { x } = spec;

      checkBars(spec, "y");

      if ((x?.min !== undefined && x.min > spec.bins[0]![0]) || (x?.max !== undefined && x.max < spec.bins.at(-1)![1])) {
        fail(title, "its x axis has to run over every bin.");
      }

      return spec;
    }

    case "heatmap": {
      const spec = { ...shared, form, ...readHeatmap(raw, title) };

      labelOnly(spec, "x", "columns'");
      labelOnly(spec, "y", "rows'");

      return spec;
    }
  }
}

/**
 * Checks that an axis along names takes nothing but its label.
 *
 * @param spec - The chart
 * @param key - The axis
 * @param whose - What it runs along, as an error names it: "categories'", "rows'"...
 */
function labelOnly(spec: Spec, key: "x" | "y", whose: string): void {
  const axis = spec[key];

  if (axis && (axis.min !== undefined || axis.max !== undefined || axis.ticks !== undefined)) {
    fail(spec.title, `its ${key} axis runs along its ${whose} names, so it takes only a label.`);
  }
}

/**
 * The tops of a bar chart's bars, or of a histogram's bins: the tallest of each
 * category's, or their sum where they stack.
 *
 * @param spec - The chart
 * @returns The tops
 */
function tops(spec: Extract<Spec, { form: "bars" | "histogram" }>): number[] {
  if (spec.form === "histogram") {
    return spec.bins.map(bin => bin[2]);
  }

  return spec.categories.map((_, i) => {
    const values = spec.series.map(series => series.values[i]!);

    return spec.stacked ? snap(values.reduce((a, b) => a + b, 0)) : Math.max(...values);
  });
}

/**
 * Checks the axis a bar chart's bars, or a histogram's bins, grow along: bars start at
 * 0, so it does, and it runs past the tallest of them, which is above 0 unless the axis
 * says where it ends.
 *
 * @param spec - The chart
 * @param up - The axis
 */
function checkBars(spec: Extract<Spec, { form: "bars" | "histogram" }>, up: "x" | "y"): void {
  const axis = spec[up];
  const top = Math.max(...tops(spec));

  if (axis?.min !== undefined && axis.min !== 0) {
    fail(spec.title, `bars start at 0, and so does its ${up} axis.`);
  }

  if (axis?.max !== undefined && axis.max < top) {
    fail(spec.title, `its ${up} axis stops at ${num(axis.max)}, below its tallest bar, at ${num(top)}.`);
  }

  if (axis?.max === undefined && top === 0) {
    fail(spec.title, `its bars are all 0, so its ${up} axis needs a max to draw them against.`);
  }
}

/**
 * A clean step between ticks, five or so across a range: 1, 2 or 5 times a power of ten,
 * whichever lands nearest, as D3 picks them.
 *
 * @param span - The range the ticks cover
 * @returns The step
 */
function step(span: number): number {
  const raw = span / 5;
  const power = 10 ** Math.floor(Math.log10(raw));
  const error = raw / power;

  return (error >= Math.sqrt(50) ? 10 : error >= Math.sqrt(10) ? 5 : error >= Math.SQRT2 ? 2 : 1) * power;
}

/**
 * An axis's range and ticks: the chart's own, or the data's. Up the side, the range is
 * rounded out to the next clean step, so the top line is a tick; along the bottom, it
 * ends where the data does, with no empty run on either side.
 *
 * @param axis - What the chart says of the axis
 * @param values - The data along it
 * @param roundOut - Whether to round the data's range out to clean steps
 * @param name - The axis, as an error names it: the chart's title and "x" or "y"
 * @param name.title - The chart's title
 * @param name.key - Which axis
 * @returns The axis
 */
function scale(axis: Axis | undefined, values: number[], roundOut: boolean, name: { title: string; key: string }): Scale {
  let min = axis?.min ?? Math.min(...values);
  let max = axis?.max ?? Math.max(...values);

  // All the data at one value, with no range given: a step either side of it.
  if (min === max && axis?.min === undefined && axis?.max === undefined) {
    min -= 1;
    max += 1;
  }

  if (!(min < max)) {
    fail(name.title, `its ${name.key} axis runs from ${num(min)} to ${num(max)}: its min has to be below its max.`);
  }

  const by = step(max - min);

  if (roundOut && axis?.min === undefined) {
    min = snap(Math.floor(min / by) * by);
  }

  if (roundOut && axis?.max === undefined) {
    max = snap(Math.ceil(max / by) * by);
  }

  // The steps from the first one in the range to the last, a hair of floating point
  // either way kept in: -0.3 / 0.1 is -2.9999999999999996.
  const first = Math.ceil(min / by - 1e-9);
  const ticks = axis?.ticks ?? Array.from({ length: Math.floor((max - first * by) / by + 1e-9) + 1 }, (_, i) => snap((first + i) * by));

  return { min, max, ticks: ticks.filter(t => t >= min && t <= max) };
}

/**
 * The axis a bar chart's bars, or a histogram's bins, grow along: from 0, rounded out
 * past the tallest.
 *
 * @param spec - The chart
 * @param key - The axis
 * @returns The axis
 */
function barScale(spec: Extract<Spec, { form: "bars" | "histogram" }>, key: "x" | "y"): Scale {
  return scale({ ...spec[key], min: 0 }, tops(spec), true, { title: spec.title, key });
}

/**
 * A series' place in the palette, as the styles name it.
 *
 * @param i - The series' index
 * @returns Its slot, from 1
 */
function slot(i: number): string {
  return String(i + 1);
}

/**
 * A share of the plot's box, as a style gives it.
 *
 * @param n - The share, from 0 to 1
 * @returns It, in percent
 */
function share(n: number): string {
  return `${round(n * 100)}%`;
}

/**
 * The plot's box, which the readout reads from, and the keyboard reaches, with the note
 * the readout writes in over it.
 *
 * @param title - The chart's title, the plot's name for screen readers
 * @param children - What it holds
 * @returns The box
 */
function plotOf(title: string, children: Element[]): Element {
  return h("div", { className: ["chart-plot"], role: "img", ariaLabel: title, tabIndex: 0 }, [
    ...children,
    h("div", { className: ["chart-tip"], ariaHidden: "true", hidden: true }),
  ]);
}

/**
 * The drawing a plot's words lie over: its gridlines and its baseline, and its marks
 * over them.
 *
 * @param grid - The gridlines' path
 * @param marks - The marks
 * @returns The drawing
 */
function frame(grid: string, marks: Element[] = []): Element {
  return h("svg", { viewBox: `0 0 ${SIZE} ${SIZE}`, preserveAspectRatio: "none", ariaHidden: "true" }, [
    h("path", { className: ["chart-grid"], d: grid }),
    h("path", { className: ["chart-axis"], d: `M0 ${SIZE}H${SIZE}` }),
    ...marks,
  ]);
}

/**
 * A word along an axis: a value along the bottom or up the side, or a heatmap's column's
 * name, centered on its place.
 *
 * @param key - The axis: "x" along the bottom, "y" up the side
 * @param at - Where along it, from 0 to 1: across from the left, or down from the top
 * @param text - What it reads
 * @returns The word
 */
function tick(key: "x" | "y", at: number, text: string): Element {
  return h("span", { className: ["chart-tick", `chart-t${key}`], style: `${key === "x" ? "left" : "top"}: ${share(at)}` }, [text]);
}

/**
 * The values up the side, and the gridlines across at each.
 *
 * @param y - The axis
 * @returns The gridlines' path, and the values
 */
function sideTicks(y: Scale): { grid: string; ticks: Element[] } {
  const at = (t: number) => round(SIZE - fraction(t, y.min, y.max) * SIZE);

  return {
    grid: y.ticks.map(t => `M0 ${at(t)}H${SIZE}`).join(""),
    ticks: y.ticks.map(t => tick("y", at(t) / SIZE, num(t))),
  };
}

/**
 * The values along the bottom.
 *
 * @param x - The axis
 * @returns The values
 */
function bottomTicks(x: Scale): Element[] {
  return x.ticks.map(t => tick("x", fraction(t, x.min, x.max), num(t)));
}

/**
 * The legend, from two series on: each one's name, after a key in its color, shaped as
 * its marks are.
 *
 * @param series - The series, each with what it is drawn as
 * @returns The legend, or nothing for one series
 */
function legendOf(series: { name: string; kind: string }[]): Element[] {
  return series.length > 1
    ? [h("ul", { className: ["chart-legend"] }, series.map((one, i) => h("li", {}, [h("span", { className: ["chart-key"], dataS: slot(i), dataKind: one.kind, ariaHidden: "true" }), one.name])))]
    : [];
}

/**
 * Every value, for whoever can't, or would rather not, read them off the marks: a table
 * as wide as the column, in a box that scrolls it once it's tall or wide, and that the
 * keyboard scrolls once it reaches the table, as the posts' other tables are
 * (prose-links.ts).
 *
 * @param title - The chart's title, the table's name for screen readers
 * @param head - The columns' names
 * @param rows - The rows, each a name (a header of its own, where `named`) and values
 * @param named - Whether each row's first cell names it
 * @returns The table, in its box
 */
function tableOf(title: string, head: string[], rows: string[][], named = false): Element {
  return h("div", { className: ["table-box"] }, [h("table", { tabIndex: 0, ariaLabel: title }, [
    h("thead", {}, [h("tr", {}, head.map(cell => h("th", {}, [cell])))]),
    h("tbody", {}, rows.map(([first, ...rest]) => h("tr", {}, [h(named ? "th" : "td", {}, [first!]), ...rest.map(cell => h("td", {}, [cell]))]))),
  ])]);
}

/**
 * A chart's parts, drawn, that its figure holds: what its box holds between its axes'
 * names (its plot, and any names laid out beside it), its legend and its table; and what
 * its readout reads, if it has one.
 */
type Drawn = { box: Element[]; legend: Element[]; table: Element; chart?: Chart };

/**
 * A chart on a pair of number axes: lines, points and areas.
 *
 * @param spec - The chart
 * @returns Its parts
 */
function drawXY(spec: Extract<Spec, { form: "xy" }>): Drawn {
  // A stacked area's line runs along the top of the ones under it.
  const lines = spec.stacked
    ? spec.series.map((series, i) => series.points.map(([px], j) => [px, snap(spec.series.slice(0, i + 1).reduce((sum, one) => sum + one.points[j]![1], 0))] as [number, number]))
    : spec.series.map(series => series.points);
  const all = lines.flat();
  const areas = spec.series.some(series => series.kind === "area");
  const x = scale(spec.x, all.map(p => p[0]), false, { title: spec.title, key: "x" });
  // An area's wash reaches down to 0, which its axis shows.
  const y = scale(spec.y, [...all.map(p => p[1]), ...(areas ? [0] : [])], true, { title: spec.title, key: "y" });
  const sx = (v: number) => round(fraction(v, x.min, x.max) * SIZE);
  const sy = (v: number) => round(SIZE - fraction(v, y.min, y.max) * SIZE);
  const path = (points: [number, number][]) => points.map((p, j) => `${j ? "L" : "M"}${sx(p[0])} ${sy(p[1])}`).join("");
  const base = Math.min(Math.max(0, y.min), y.max);
  const side = sideTicks(y);
  // From two series on, each is named: in a legend, in the table, and at a line's end.
  const named = spec.series.length > 1;

  // The marks, under a crosshair the hover readout moves; the areas' washes under the
  // rest, each from its line down to the area under it, or to the bottom.
  const marks: Element[] = [];

  spec.series.forEach((series, i) => {
    if (series.kind === "area") {
      const under = spec.stacked && i > 0 ? lines[i - 1]! : lines[i]!.map(([px]) => [px, base] as [number, number]);

      marks.push(h("path", { className: ["chart-fill"], dataS: slot(i), d: `${path(lines[i]!)}${path([...under].reverse()).replace("M", "L")}Z` }));
    }
  });

  spec.series.forEach((series, i) => {
    if (series.kind !== "points") {
      marks.push(h("path", { className: ["chart-line"], dataS: slot(i), d: path(lines[i]!) }));

      return;
    }

    // A dot is a stroke of no length with round ends: round at any stretch of the box.
    const dots = series.points.map(p => `M${sx(p[0])} ${sy(p[1])}h0`).join("");

    marks.push(h("path", { className: ["chart-ring"], d: dots }), h("path", { className: ["chart-dot"], dataS: slot(i), d: dots }));
  });

  marks.push(h("path", { className: ["chart-cross"], d: `M0 0V${SIZE}` }));

  // The lines' names at their ends, from two series on, unless two ends crowd each
  // other. Each sits on the side its line doesn't come from: over the end of a line that
  // rises into it, under the end of one that falls into it.
  const ends = named
    ? spec.series.flatMap((series, i) => {
        if (series.kind === "points") {
          return [];
        }

        const line = lines[i]!;
        const end = line.reduce((a, b) => (b[0] >= a[0] ? b : a));
        const before = line[line.indexOf(end) - 1] ?? end;

        return [{ series, end, falls: end[1] < before[1] }];
      })
    : [];
  const crowded = ends.some((a, j) => ends.slice(j + 1).some(b => Math.abs(sy(a.end[1]) - sy(b.end[1])) < 90 && Math.abs(sx(a.end[0]) - sx(b.end[0])) < 250));

  return {
    box: [plotOf(spec.title, [
      frame(side.grid + x.ticks.map(t => `M${sx(t)} 0V${SIZE}`).join(""), marks),
      ...side.ticks,
      ...bottomTicks(x),
      ...(crowded ? [] : ends.map(({ series, end, falls }) => h("span", { className: ["chart-end"], dataBelow: falls ? "" : undefined, style: `left: ${share(sx(end[0]) / SIZE)}; top: ${share(sy(end[1]) / SIZE)}` }, [series.name]))),
    ])],
    legend: legendOf(spec.series),
    table: tableOf(spec.title, [...(named ? ["Series"] : []), label(spec.x) || "x", label(spec.y) || "y"], spec.series.flatMap(series => series.points.map(p => [...(named ? [series.name] : []), num(p[0]), num(p[1])]))),
    chart: { form: "xy", x: [x.min, x.max], y: [y.min, y.max], xLabel: label(spec.x), yLabel: label(spec.y), series: spec.series } satisfies Chart,
  };
}

/**
 * A bar chart's plot, its bars standing up from the bottom: side by side in each
 * category, or stacked, the first series at the bottom; its categories' names under it.
 *
 * @param spec - The chart
 * @returns Its plot and its names, and what its readout reads
 */
function drawColumns(spec: Extract<Spec, { form: "bars" }>): Pick<Drawn, "box" | "chart"> {
  const y = barScale(spec, "y");
  const side = sideTicks(y);
  const n = spec.categories.length;
  const height = (value: number) => share(value / y.max);

  const bands = spec.categories.map((_, i) => {
    let under = 0;
    const bars = spec.stacked
      ? [h("div", { className: ["chart-stack"] }, spec.series.flatMap((series, s) => {
          const value = series.values[i]!;
          const bar = h("div", { className: ["chart-bar"], dataS: slot(s), style: `bottom: ${height(under)}; height: ${height(value)}` });

          under += value;

          return value > 0 ? [bar] : [];
        }))]
      : spec.series.map((series, s) => h("div", { className: ["chart-bar"], dataS: slot(s), style: `height: ${height(series.values[i]!)}` }));

    return h("div", { className: ["chart-band"], dataMark: "", style: `left: ${share(i / n)}; width: ${share(1 / n)}` }, bars);
  });

  return {
    box: [
      plotOf(spec.title, [frame(side.grid), ...bands, ...side.ticks]),
      // The categories' names under the plot, each as wide as its band, in a row of their
      // own: a long one wraps, and the row grows with it, rather than run into the axis's
      // name under it. The table has them for screen readers, as the plot's other words.
      h("div", { className: ["chart-names"], ariaHidden: "true" }, spec.categories.map(category => h("span", { className: ["chart-name"] }, [category]))),
    ],
    chart: { form: "bars", categories: spec.categories, series: spec.series } satisfies Chart,
  };
}

/**
 * A bar chart's plot, its bars running across from the side, a row for each category,
 * each bar with its value at its tip: every value is read off the bars, so it takes no
 * readout and no ticks.
 *
 * @param spec - The chart
 * @returns Its plot
 */
function drawRows(spec: Extract<Spec, { form: "bars" }>): Pick<Drawn, "box"> {
  const all = tops(spec);
  const x = barScale(spec, "x");
  const width = (value: number) => `--w: ${round(value / x.max * 10000) / 10000}`;

  const rows = spec.categories.map((category, i) => {
    const bars = spec.stacked
      ? [h("div", { className: ["chart-across"] }, [
          h("div", { className: ["chart-stack"], style: width(all[i]!) }, spec.series.flatMap((series, s) => {
            const value = series.values[i]!;

            return value > 0 ? [h("div", { className: ["chart-bar"], dataS: slot(s), style: `width: ${share(value / all[i]!)}` })] : [];
          })),
          h("span", { className: ["chart-value"] }, [num(all[i]!)]),
        ])]
      : spec.series.map((series, s) => h("div", { className: ["chart-across"] }, [
          h("div", { className: ["chart-bar"], dataS: slot(s), style: width(series.values[i]!) }),
          h("span", { className: ["chart-value"] }, [num(series.values[i]!)]),
        ]));

    return h("div", { className: ["chart-row"] }, [h("span", { className: ["chart-name"] }, [category]), h("div", { className: ["chart-track"] }, bars)]);
  });

  return { box: [h("div", { className: ["chart-rows"], role: "img", ariaLabel: spec.title }, rows)] };
}

/**
 * A bar chart: its plot, up or across, a legend keyed as bars, and a table with a row
 * for each category and a column for each series.
 *
 * @param spec - The chart
 * @returns Its parts
 */
function drawBars(spec: Extract<Spec, { form: "bars" }>): Drawn {
  const [along, up] = (spec.horizontal ? [spec.y, spec.x] : [spec.x, spec.y]).map(label);
  const head = spec.series.length > 1 ? spec.series.map(series => series.name) : [up || "Value"];

  return {
    ...(spec.horizontal ? drawRows(spec) : drawColumns(spec)),
    legend: legendOf(spec.series.map(series => ({ name: series.name, kind: "bars" }))),
    table: tableOf(spec.title, [along || "Category", ...head], spec.categories.map((category, i) => [category, ...spec.series.map(series => num(series.values[i]!))]), true),
  };
}

/**
 * A histogram: its bins side by side along a number axis, a gap of the page's color
 * between them.
 *
 * @param spec - The chart
 * @returns Its parts
 */
function drawHistogram(spec: Extract<Spec, { form: "histogram" }>): Drawn {
  const x = scale(spec.x, [spec.bins[0]![0], spec.bins.at(-1)![1]], false, { title: spec.title, key: "x" });
  const y = barScale(spec, "y");
  const side = sideTicks(y);
  const across = (v: number) => fraction(v, x.min, x.max);

  return {
    box: [plotOf(spec.title, [
      frame(side.grid),
      ...spec.bins.map(([from, to, count]) => h("div", { className: ["chart-bin"], dataMark: "", dataS: "1", style: `left: ${share(across(from))}; width: ${share(across(to) - across(from))}; height: ${share(count / y.max)}` })),
      ...side.ticks,
      ...bottomTicks(x),
    ])],
    legend: [],
    table: tableOf(spec.title, ["From", "To", label(spec.y) || "Count"], spec.bins.map(bin => bin.map(num))),
    chart: { form: "histogram", x: [x.min, x.max], xLabel: label(spec.x), name: label(spec.y) || "count", bins: spec.bins } satisfies Chart,
  };
}

/**
 * A heatmap: a grid of cells, each shaded by its value, a gap of the page's color
 * between them, and a key from the bottom of its range to the top. Its names along the
 * side and the bottom thin out past eight, to every second one or more, so eight show at
 * most.
 *
 * @param spec - The chart
 * @returns Its parts
 */
function drawHeatmap(spec: Extract<Spec, { form: "heatmap" }>): Drawn {
  const [low, high] = spec.range;
  // Which names to show along a side: all of them, up to eight, else every second, third
  // or later one from the first, so eight at most.
  const shown = (i: number, count: number) => i % Math.ceil(count / MAX_NAMES) === 0;
  const x = label(spec.x);
  const y = label(spec.y);

  return {
    box: [
      // Its rows' names, in a column of their own beside the cells, as wide as the
      // longest, each in its row: a word names a row as well as a number does. The table
      // has them for screen readers, as the plot's other words.
      h("div", { className: ["chart-side"], ariaHidden: "true", style: `grid-template-rows: repeat(${spec.rows.length}, minmax(0, 1fr))` }, spec.rows.flatMap((row, r) => (shown(r, spec.rows.length) ? [h("span", { style: `grid-row: ${r + 1}` }, [row])] : []))),
      plotOf(spec.title, [
        h("div", { className: ["chart-cells"], style: `grid-template-columns: repeat(${spec.columns.length}, 1fr); grid-template-rows: repeat(${spec.rows.length}, 1fr)` }, spec.cells.flat().map(value => h("div", { className: ["chart-cell"], dataMark: "", style: `--t: ${share(fraction(value, low, high))}` }))),
        ...spec.columns.flatMap((column, c) => (shown(c, spec.columns.length) ? [tick("x", middle(c, spec.columns.length), column)] : [])),
      ]),
    ],
    legend: [h("div", { className: ["chart-ramp"], ariaHidden: "true" }, [h("span", {}, [num(low)]), h("span", { className: ["chart-ramp-bar"] }), h("span", {}, [num(high)])])],
    table: tableOf(spec.title, [`${y || "row"} ↓ ${x || "column"} →`, ...spec.columns], spec.rows.map((row, r) => [row, ...spec.cells[r]!.map(num)]), true),
    chart: { form: "heatmap", xLabel: x, yLabel: y, rows: spec.rows, columns: spec.columns, cells: spec.cells } satisfies Chart,
  };
}

/**
 * The chart, drawn.
 *
 * @param spec - The chart
 * @returns Its figure
 */
function draw(spec: Spec): Element {
  const drawn = spec.form === "xy"
    ? drawXY(spec)
    : spec.form === "bars"
      ? drawBars(spec)
      : spec.form === "histogram" ? drawHistogram(spec) : drawHeatmap(spec);
  const x = label(spec.x);
  const y = label(spec.y);

  return h("figure", {
    className: ["chart"],
    dir: "ltr",
    style: spec.aspect ? `--chart-aspect: ${spec.aspect}` : undefined,
    // What the hover readout reads (scripts/charts.ts).
    dataChart: drawn.chart ? JSON.stringify(drawn.chart) : undefined,
  }, [
    h("figcaption", { className: ["chart-title"] }, [spec.title]),
    h("div", { className: ["chart-box"] }, [
      ...(y ? [h("span", { className: ["chart-yl"] }, [y])] : []),
      ...drawn.box,
      ...(x ? [h("span", { className: ["chart-xl"] }, [x])] : []),
    ]),
    ...drawn.legend,
    h("details", { className: ["chart-data"] }, [h("summary", {}, ["The numbers"]), drawn.table]),
  ]);
}

/** A fenced block of chart data, drawn in its place. */
const chart = {
  name: "chart",
  element: {
    filter: ["pre"],
    visit(node: Readonly<Element>, ctx: Context): Element | void {
      const code = node.children.find(child => classes(child).includes("language-chart"));

      return code ? draw(read(ctx.textContent(code))) : undefined;
    },
  },
};

/**
 * Leaves a chart's data out of the code Astro colors: it is drawn instead. The default
 * leaves out math the same way.
 *
 * @param markdown - Astro's Markdown config
 */
function excludeCharts(markdown: Record<string, unknown>): void {
  const highlight = markdown.syntaxHighlight as false | "shiki" | "prism" | { type?: string; excludeLangs?: string[] };

  if (typeof highlight === "object") {
    markdown.syntaxHighlight = { ...highlight, excludeLangs: [...(highlight.excludeLangs ?? []), "chart"] };
  }
  else if (highlight) {
    markdown.syntaxHighlight = { type: highlight, excludeLangs: ["chart"] };
  }
}

/**
 * The integration that has Astro's Markdown processor draw charts.
 *
 * @returns The integration
 */
export default function proseCharts(): AstroIntegration {
  return satteri("prose-charts", {
    plugins: [chart],
    files: ["src/lib/prose-charts.ts", "src/lib/satteri.ts", "src/scripts/chart-data.ts", "node_modules/yaml/package.json"],
    configure: excludeCharts,
  });
}
