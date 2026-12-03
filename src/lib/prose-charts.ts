import type { AstroIntegration } from "astro";

import type { Chart } from "../scripts/chart-data";
import type { Element, Node } from "./satteri";

import { parse } from "yaml";

import { num, SIZE } from "../scripts/chart-data";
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
 * Each series is a line (`kind: line`, the default) or points (`kind: points`), on one
 * pair of number axes, never two y-scales. At most three series, each in its place in
 * the palette's fixed order (global.css), named in a legend from two on, and labeled
 * at its end where the ends don't crowd each other. An axis takes its range and ticks
 * from the data, rounded out to clean steps, unless the chart gives its own.
 *
 * Drawn as the site is built, into the page: the marks are an SVG stretched to the
 * plot's box, with strokes that keep their width, and every word is HTML laid over it,
 * so the text keeps the page's font and size at any width. Nothing in it is a style or
 * a script for the site's security policy to allow. The hover readout is a small
 * script's (scripts/charts.ts), and every value is in the table under the chart too.
 * A chart that doesn't read right fails the build.
 */

type Context = { textContent: (node: Node) => string };

type Axis = { label?: string; min?: number; max?: number; ticks?: number[] };
type Series = { name: string; kind?: "line" | "points"; points: [number, number][] };
type Spec = { title: string; x?: Axis; y?: Axis; series: Series[]; aspect?: number };
type Scale = { label: string; min: number; max: number; ticks: number[] };

/** The palette's slots, each validated against the others in both themes (global.css). */
const MAX_SERIES = 3;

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
 * Reads a chart's block, and checks it is one.
 *
 * @param source - The block's text
 * @returns The chart
 */
function read(source: string): Spec {
  let spec: Spec;

  try {
    spec = parse(source) as Spec;
  }
  catch (error) {
    fail("", `its YAML doesn't read: ${(error as Error).message}`);
  }

  const title = typeof spec?.title === "string" ? spec.title.trim() : "";
  const finite = (n: unknown) => typeof n === "number" && Number.isFinite(n);
  const isPair = (point: unknown) => Array.isArray(point) && point.length === 2 && point.every(finite);
  const isAxis = (axis: Axis) => typeof axis === "object" && axis !== null && !Array.isArray(axis)
    && (axis.label === undefined || typeof axis.label === "string")
    && [axis.min, axis.max].every(n => n === undefined || finite(n))
    && (axis.ticks === undefined || (Array.isArray(axis.ticks) && axis.ticks.every(finite)));

  if (!title) {
    fail("", "a chart needs a title, which its caption and its name for screen readers are.");
  }

  if (!Array.isArray(spec.series) || spec.series.length === 0 || spec.series.length > MAX_SERIES) {
    fail(title, `a chart has one to ${MAX_SERIES} series.`);
  }

  spec.series.forEach((series, i) => {
    if (typeof series?.name !== "string" || !series.name.trim()) {
      fail(title, `series ${i + 1} needs a name.`);
    }

    if (series.kind !== undefined && series.kind !== "line" && series.kind !== "points") {
      fail(title, `"${series.name}" is a line or points, not ${String(series.kind)}.`);
    }

    if (!Array.isArray(series.points) || series.points.length < (series.kind === "points" ? 1 : 2) || !series.points.every(isPair)) {
      fail(title, `"${series.name}" needs its points as [x, y] pairs of numbers, two at least for a line.`);
    }
  });

  (["x", "y"] as const).forEach((key) => {
    const axis = spec[key];

    if (axis !== undefined && !isAxis(axis)) {
      fail(title, `its ${key} axis takes a label, a min, a max and ticks, all but the label numbers.`);
    }
  });

  if (spec.aspect !== undefined && !(finite(spec.aspect) && spec.aspect > 0)) {
    fail(title, "its aspect is its width over its height, a number above 0.");
  }

  return { ...spec, title };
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

  // The steps from the first one in the range to the last.
  const first = Math.ceil(min / by);
  const ticks = axis?.ticks ?? Array.from({ length: Math.floor((max - first * by) / by + 1e-9) + 1 }, (_, i) => snap((first + i) * by));

  return { label: axis?.label?.trim() ?? "", min, max, ticks: ticks.filter(t => t >= min && t <= max) };
}

/**
 * The chart, drawn.
 *
 * @param spec - The chart
 * @returns Its figure
 */
function draw(spec: Spec): Element {
  const all = spec.series.flatMap(series => series.points);
  const x = scale(spec.x, all.map(p => p[0]), false, { title: spec.title, key: "x" });
  const y = scale(spec.y, all.map(p => p[1]), true, { title: spec.title, key: "y" });
  const sx = (v: number) => round((v - x.min) / (x.max - x.min) * SIZE);
  const sy = (v: number) => round(SIZE - (v - y.min) / (y.max - y.min) * SIZE);
  // Where on the plot's box a value is, for the words laid over it.
  const left = (v: number) => `${round(sx(v) / SIZE * 100)}%`;
  const top = (v: number) => `${round(sy(v) / SIZE * 100)}%`;
  const kind = (series: Series) => series.kind ?? "line";
  const slot = (i: number) => String(i + 1);
  // From two series on, each is named: in a legend, in the table, and at a line's end.
  const named = spec.series.length > 1;

  // The marks, under a crosshair the hover readout moves.
  const marks: Element[] = [
    h("path", { className: ["chart-grid"], d: [...y.ticks.map(t => `M0 ${sy(t)}H${SIZE}`), ...x.ticks.map(t => `M${sx(t)} 0V${SIZE}`)].join("") }),
    h("path", { className: ["chart-axis"], d: `M0 ${SIZE}H${SIZE}` }),
  ];

  spec.series.forEach((series, i) => {
    if (kind(series) === "line") {
      marks.push(h("path", { className: ["chart-line"], dataS: slot(i), d: series.points.map((p, j) => `${j ? "L" : "M"}${sx(p[0])} ${sy(p[1])}`).join("") }));

      return;
    }

    // A dot is a stroke of no length with round ends: round at any stretch of the box.
    const dots = series.points.map(p => `M${sx(p[0])} ${sy(p[1])}h0`).join("");

    marks.push(h("path", { className: ["chart-ring"], d: dots }), h("path", { className: ["chart-dot"], dataS: slot(i), d: dots }));
  });

  marks.push(h("path", { className: ["chart-cross"], d: `M0 0V${SIZE}` }));

  // The lines' names at their ends, from two lines on, unless two ends crowd each other.
  // Each sits on the side its line doesn't come from: over the end of a line that rises
  // into it, under the end of one that falls into it.
  const ends = named
    ? spec.series.filter(series => kind(series) === "line").map((series) => {
        const end = series.points.reduce((a, b) => (b[0] >= a[0] ? b : a));
        const before = series.points[series.points.indexOf(end) - 1] ?? end;

        return { series, end, falls: end[1] < before[1] };
      })
    : [];
  const crowded = ends.some((a, j) => ends.slice(j + 1).some(b => Math.abs(sy(a.end[1]) - sy(b.end[1])) < 90 && Math.abs(sx(a.end[0]) - sx(b.end[0])) < 250));

  const plot = h("div", { className: ["chart-plot"], role: "img", ariaLabel: spec.title, tabIndex: 0 }, [
    h("svg", { viewBox: `0 0 ${SIZE} ${SIZE}`, preserveAspectRatio: "none", ariaHidden: "true" }, marks),
    ...y.ticks.map(t => h("span", { className: ["chart-tick", "chart-ty"], style: `top: ${top(t)}` }, [num(t)])),
    ...x.ticks.map(t => h("span", { className: ["chart-tick", "chart-tx"], style: `left: ${left(t)}` }, [num(t)])),
    ...(crowded ? [] : ends.map(({ series, end, falls }) => h("span", { className: ["chart-end"], dataBelow: falls ? "" : undefined, style: `left: ${left(end[0])}; top: ${top(end[1])}` }, [series.name]))),
    h("div", { className: ["chart-tip"], ariaHidden: "true", hidden: true }),
  ]);

  // Every value, for whoever can't, or would rather not, read them off the marks.
  // It scrolls once it's tall, so the keyboard can reach it, as the posts' other
  // tables can (prose-links.ts).
  const table = h("table", { tabIndex: 0, ariaLabel: spec.title }, [
    h("thead", {}, [h("tr", {}, [...(named ? [h("th", {}, ["Series"])] : []), h("th", {}, [x.label || "x"]), h("th", {}, [y.label || "y"])])]),
    h("tbody", {}, spec.series.flatMap(series => series.points.map(p => h("tr", {}, [...(named ? [h("td", {}, [series.name])] : []), h("td", {}, [num(p[0])]), h("td", {}, [num(p[1])])])))),
  ]);

  return h("figure", {
    className: ["chart"],
    dir: "ltr",
    style: spec.aspect ? `--chart-aspect: ${spec.aspect}` : undefined,
    // What the hover readout reads (scripts/charts.ts).
    dataChart: JSON.stringify({ x: [x.min, x.max], y: [y.min, y.max], xLabel: x.label, yLabel: y.label, series: spec.series.map(s => ({ name: s.name, kind: kind(s), points: s.points })) } satisfies Chart),
  }, [
    h("figcaption", { className: ["chart-title"] }, [spec.title]),
    h("div", { className: ["chart-box"] }, [
      ...(y.label ? [h("span", { className: ["chart-yl"] }, [y.label])] : []),
      plot,
      ...(x.label ? [h("span", { className: ["chart-xl"] }, [x.label])] : []),
    ]),
    ...(named
      ? [h("ul", { className: ["chart-legend"] }, spec.series.map((series, i) => h("li", {}, [h("span", { className: ["chart-key"], dataS: slot(i), dataKind: kind(series), ariaHidden: "true" }), series.name])))]
      : []),
    h("details", { className: ["chart-data"] }, [h("summary", {}, ["The numbers"]), table]),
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
