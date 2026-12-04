import type { AstroIntegration } from "astro";

import type { Chart, Series } from "../scripts/chart-data";
import type { Element, Node } from "./satteri";

import { parse } from "yaml";

import { fraction, num, SIZE } from "../scripts/chart-data";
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
 * At most three series, each in its place in the palette's fixed order (global.css),
 * named in a legend from two on, and labeled at a line's end where the ends don't crowd
 * each other. An axis takes its range and ticks from the data, rounded out to clean
 * steps up the side, unless the chart gives its own.
 *
 * Drawn as the site is built, into the page: lines, points and areas are an SVG
 * stretched to the plot's box, with strokes that keep their width, and every word is
 * HTML laid over it, so the text keeps the page's font and size at any width. Nothing in
 * it is a style or a script for the site's security policy to allow. The hover readout
 * is a small script's (scripts/charts.ts), and every value is in the table under the
 * chart too. A chart that doesn't read right, or says what it doesn't take, fails the
 * build.
 */

type Context = { textContent: (node: Node) => string };

type Axis = { label?: string; min?: number; max?: number; ticks?: number[] };
type Scale = { min: number; max: number; ticks: number[] };

type Spec = { title: string; x?: Axis; y?: Axis; aspect?: number; stacked: boolean; series: Series[] };

/** The palette's slots, each validated against the others in both themes (global.css). */
const MAX_SERIES = 3;

/** What a chart takes. */
const KEYS = ["title", "x", "y", "aspect", "series", "stacked"];

/** What a series takes. */
const SERIES_KEYS = ["name", "kind", "points"];

/** What an axis takes. */
const AXIS_KEYS = ["label", "min", "max", "ticks"];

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
 * Whether a value is a point: two numbers.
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
 * Reads a chart's series: one to three, each named, each saying nothing a series doesn't
 * take.
 *
 * @param raw - The chart, as its YAML reads
 * @param title - Its title
 * @returns The series, each as its YAML reads, its name trimmed
 */
function seriesOf(raw: Record<string, unknown>, title: string): (Record<string, unknown> & { name: string })[] {
  const { series } = raw;

  if (!Array.isArray(series) || series.length === 0 || series.length > MAX_SERIES) {
    fail(title, `a chart has one to ${MAX_SERIES} series.`);
  }

  return series.map((one: unknown, i) => {
    const name = (one as { name?: unknown } | null)?.name;

    if (typeof name !== "string" || !name.trim()) {
      fail(title, `series ${i + 1} needs a name.`);
    }

    only(title, one as object, SERIES_KEYS, `"${name.trim()}"`);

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
  const series = seriesOf(raw, title).map(({ name, kind = "line", points }) => {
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
 * Reads a chart's block, and checks it is one.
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

  only(title, raw, KEYS, "a chart");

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

  if (raw.stacked !== undefined && typeof raw.stacked !== "boolean") {
    fail(title, "its stacked is true or false.");
  }

  const stacked = raw.stacked === true;

  return { title, ...axes, aspect: raw.aspect as number | undefined, stacked, series: readXY(raw, title, stacked) };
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
function frame(grid: string, marks: Element[]): Element {
  return h("svg", { viewBox: `0 0 ${SIZE} ${SIZE}`, preserveAspectRatio: "none", ariaHidden: "true" }, [
    h("path", { className: ["chart-grid"], d: grid }),
    h("path", { className: ["chart-axis"], d: `M0 ${SIZE}H${SIZE}` }),
    ...marks,
  ]);
}

/**
 * A value along an axis: along the bottom or up the side, centered on its place.
 *
 * @param key - The axis: "x" along the bottom, "y" up the side
 * @param at - Where along it, from 0 to 1: across from the left, or down from the top
 * @param text - What it reads
 * @returns The value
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
 * Every value, for whoever can't, or would rather not, read them off the marks. It
 * scrolls once it's tall, so the keyboard can reach it, as the posts' other tables can
 * (prose-links.ts).
 *
 * @param title - The chart's title, the table's name for screen readers
 * @param head - The columns' names
 * @param rows - The rows
 * @returns The table
 */
function tableOf(title: string, head: string[], rows: string[][]): Element {
  return h("table", { tabIndex: 0, ariaLabel: title }, [
    h("thead", {}, [h("tr", {}, head.map(cell => h("th", {}, [cell])))]),
    h("tbody", {}, rows.map(row => h("tr", {}, row.map(cell => h("td", {}, [cell]))))),
  ]);
}

/** A chart's parts, drawn, that its figure holds, and what its readout reads. */
type Drawn = { plot: Element; legend: Element[]; table: Element; chart: Chart };

/**
 * A chart on a pair of number axes: lines, points and areas.
 *
 * @param spec - The chart
 * @returns Its parts
 */
function drawXY(spec: Spec): Drawn {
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
    plot: plotOf(spec.title, [
      frame(side.grid + x.ticks.map(t => `M${sx(t)} 0V${SIZE}`).join(""), marks),
      ...side.ticks,
      ...bottomTicks(x),
      ...(crowded ? [] : ends.map(({ series, end, falls }) => h("span", { className: ["chart-end"], dataBelow: falls ? "" : undefined, style: `left: ${share(sx(end[0]) / SIZE)}; top: ${share(sy(end[1]) / SIZE)}` }, [series.name]))),
    ]),
    legend: legendOf(spec.series),
    table: tableOf(spec.title, [...(named ? ["Series"] : []), label(spec.x) || "x", label(spec.y) || "y"], spec.series.flatMap(series => series.points.map(p => [...(named ? [series.name] : []), num(p[0]), num(p[1])]))),
    chart: { x: [x.min, x.max], y: [y.min, y.max], xLabel: label(spec.x), yLabel: label(spec.y), series: spec.series } satisfies Chart,
  };
}

/**
 * The chart, drawn.
 *
 * @param spec - The chart
 * @returns Its figure
 */
function draw(spec: Spec): Element {
  const drawn = drawXY(spec);
  const x = label(spec.x);
  const y = label(spec.y);

  return h("figure", {
    className: ["chart"],
    dir: "ltr",
    style: spec.aspect ? `--chart-aspect: ${spec.aspect}` : undefined,
    // What the hover readout reads (scripts/charts.ts).
    dataChart: JSON.stringify(drawn.chart),
  }, [
    h("figcaption", { className: ["chart-title"] }, [spec.title]),
    h("div", { className: ["chart-box"] }, [
      ...(y ? [h("span", { className: ["chart-yl"] }, [y])] : []),
      drawn.plot,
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
