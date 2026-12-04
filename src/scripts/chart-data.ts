/*
 * What a chart's hover readout reads (charts.ts), apart from the page it runs in, so
 * the unit tests can hold it to account: the places it stops at, where each is and what
 * it reads, the stop under or nearest the pointer, and where the keys lead.
 */

/** A series on two number axes: a line, points, or an area under a line. */
export type Series = { name: string; kind: "line" | "points" | "area"; points: [number, number][] };

/** A bar chart's series: a value for each of its categories. */
export type Bars = { name: string; values: number[] };

/** A histogram's bin: where it starts, where it ends, and its count. */
export type Bin = [number, number, number];

/** A chart as its figure hands it over (lib/prose-charts.ts), by its form. */
export type Chart
  = | { form: "xy"; x: [number, number]; y: [number, number]; xLabel: string; yLabel: string; series: Series[] }
    | { form: "bars"; categories: string[]; series: Bars[] }
    | { form: "histogram"; x: [number, number]; xLabel: string; name: string; bins: Bin[] }
    | { form: "heatmap"; xLabel: string; yLabel: string; rows: string[]; columns: string[]; cells: number[][] };

/**
 * One line of the readout: a series' value at a stop, after a key shaped as its marks
 * are, its name after it. A point's has no value, as the stop's heading says where it
 * is; a cell's has no key and no name, as it has no series.
 */
export type Row = { slot: number; kind?: Series["kind"] | "bars"; name: string; value: number | null };

/**
 * A place the readout stops at: where on the plot's box it is, from 0 to 1 across, and
 * down for a point or a cell (none for a stop read off at the top of the plot), what it
 * is called, and what it reads.
 */
export type Stop = { across: number; down: number | null; heading: string; rows: Row[] };

/** How near the pointer comes to a point for it to be read out, in pixels. */
export const REACH = 24;

/** A chart's drawing's own units across and down, which its plot's box stretches. */
export const SIZE = 1000;

const FORMAT = new Intl.NumberFormat("en", { maximumFractionDigits: 4 });

/**
 * A number's text with a true minus sign, its exponent's too.
 *
 * @param text - The text
 * @returns It, each hyphen a minus
 */
export function minus(text: string): string {
  return text.replaceAll("-", "−");
}

/**
 * A number as the chart writes it, with a true minus sign.
 *
 * @param n - The number
 * @returns Its text
 */
export function num(n: number): string {
  return minus(FORMAT.format(n));
}

/**
 * Where a value lies along a range: 0 at its min, 1 at its max.
 *
 * @param value - The value
 * @param min - The range's min
 * @param max - The range's max
 * @returns Its place
 */
export function fraction(value: number, min: number, max: number): number {
  return (value - min) / (max - min);
}

/**
 * The middle of one of a run of equal shares, from 0 to 1: a category's band, a row or
 * a column.
 *
 * @param i - Which share, from 0
 * @param count - How many there are
 * @returns Its middle
 */
export function middle(i: number, count: number): number {
  return (i + 0.5) / count;
}

/**
 * A place held to a run of them.
 *
 * @param n - The place
 * @param count - How many there are
 * @returns It, from 0 to the last
 */
function clamp(n: number, count: number): number {
  return Math.min(Math.max(n, 0), count - 1);
}

/**
 * Whether a chart on number axes has points alone, which the readout reads where each
 * is, rather than along a line.
 *
 * @param chart - The chart
 * @returns True for points alone
 */
function pointsOnly(chart: Extract<Chart, { form: "xy" }>): boolean {
  return chart.series.every(series => series.kind === "points");
}

/**
 * A line's value at a place along it, between the points on either side; none past
 * its ends. Where it rises straight up, as a step does, the value at the top.
 *
 * @param points - The line's points, in order along it
 * @param x - The place
 * @returns The value, or null
 */
export function valueAt(points: [number, number][], x: number): number | null {
  let value: number | null = null;

  points.forEach(([px, py], i) => {
    const next = points[i + 1];

    if (px === x) {
      value = py;
    }
    else if (next && (px - x) * (next[0] - x) < 0) {
      value = py + (next[1] - py) * (x - px) / (next[0] - px);
    }
  });

  return value;
}

/**
 * The stops of a chart on two number axes. With a line or an area in it, every x the
 * data has a value at, in order across, each with every series' value there (a point
 * only where it is); for points alone, every point, in order across.
 *
 * @param chart - The chart
 * @returns The stops
 */
function xyStops(chart: Extract<Chart, { form: "xy" }>): Stop[] {
  const across = (x: number) => fraction(x, ...chart.x);
  const down = (y: number) => 1 - fraction(y, ...chart.y);
  const at = (x: number) => `${chart.xLabel || "x"} = ${num(x)}`;

  if (pointsOnly(chart)) {
    return chart.series
      .flatMap((series, slot) => series.points.map(([x, y]) => ({ x, stop: { across: across(x), down: down(y), heading: `${at(x)}, ${chart.yLabel || "y"} = ${num(y)}`, rows: [{ slot, kind: series.kind, name: series.name, value: null }] } })))
      .sort((a, b) => a.x - b.x)
      .map(({ stop }) => stop);
  }

  return [...new Set(chart.series.flatMap(series => series.points.map(p => p[0])))].sort((a, b) => a - b).map(x => ({
    across: across(x),
    down: null,
    heading: at(x),
    rows: chart.series.flatMap((series, slot) => {
      const y = series.kind === "points" ? series.points.find(p => p[0] === x)?.[1] ?? null : valueAt(series.points, x);

      return y === null ? [] : [{ slot, kind: series.kind, name: series.name, value: y }];
    }),
  }));
}

/**
 * The places the readout stops at, in the order the keys step through them: across a
 * chart on number axes or a bar chart, through a histogram's bins, and row by row
 * through a heatmap's cells.
 *
 * @param chart - The chart
 * @returns The stops
 */
export function stopsOf(chart: Chart): Stop[] {
  switch (chart.form) {
    case "xy":
      return xyStops(chart);

    case "bars":
      return chart.categories.map((category, i) => ({
        across: middle(i, chart.categories.length),
        down: null,
        heading: category,
        rows: chart.series.map((series, slot) => ({ slot, kind: "bars", name: series.name, value: series.values[i]! })),
      }));

    case "histogram":
      return chart.bins.map(([from, to, count]) => ({
        across: fraction((from + to) / 2, ...chart.x),
        down: null,
        heading: `${chart.xLabel ? `${chart.xLabel}, ` : ""}${num(from)} to ${num(to)}`,
        rows: [{ slot: 0, kind: "bars", name: chart.name, value: count }],
      }));

    case "heatmap":
      return chart.rows.flatMap((row, r) => chart.columns.map((column, c) => ({
        across: middle(c, chart.columns.length),
        down: middle(r, chart.rows.length),
        heading: `${chart.xLabel || "column"} = ${column}, ${chart.yLabel || "row"} = ${row}`,
        rows: [{ slot: 0, name: "", value: chart.cells[r]![c]! }],
      })));
  }
}

/**
 * The stop the pointer is on: on a chart of lines, the one nearest across it, at any
 * distance; of points, the nearest within reach; on a bar or a bin, or a cell, the one
 * it is over. The first of those as near.
 *
 * @param chart - The chart
 * @param stops - Its stops
 * @param pointer - Where the pointer is on the plot's box, in pixels
 * @param pointer.x - Across, from its left
 * @param pointer.y - Down, from its top
 * @param box - The plot's box, in pixels
 * @param box.width - Its width
 * @param box.height - Its height
 * @returns The stop's index, or -1 for none
 */
export function stopAt(chart: Chart, stops: Stop[], pointer: { x: number; y: number }, box: { width: number; height: number }): number {
  const across = pointer.x / box.width;
  const down = pointer.y / box.height;

  switch (chart.form) {
    case "bars":
      return across >= 0 && across < 1 ? Math.floor(across * stops.length) : -1;

    case "histogram": {
      const x = chart.x[0] + across * (chart.x[1] - chart.x[0]);

      return chart.bins.findIndex(([from, to]) => x >= from && x < to);
    }

    case "heatmap":
      return across >= 0 && across < 1 && down >= 0 && down < 1 ? Math.floor(down * chart.rows.length) * chart.columns.length + Math.floor(across * chart.columns.length) : -1;

    case "xy": {
      const points = pointsOnly(chart);
      const distances = stops.map(stop => points
        ? Math.hypot(stop.across * box.width - pointer.x, stop.down! * box.height - pointer.y)
        : Math.abs(stop.across * box.width - pointer.x));
      const best = distances.indexOf(Math.min(...distances));

      return points && !(distances[best]! <= REACH) ? -1 : best;
    }
  }
}

/**
 * Where a key leads the readout: the next stop or the one before, the first or the last,
 * held to the stops there are. The left arrow, with none shown yet, starts at the last.
 *
 * @param key - The key pressed
 * @param at - The stop shown, or -1 for none
 * @param count - How many stops there are
 * @returns The stop to show, or undefined for a key it doesn't take
 */
export function stepTo(key: string, at: number, count: number): number | undefined {
  const to = ({ ArrowRight: at + 1, ArrowLeft: at < 0 ? count - 1 : at - 1, Home: 0, End: count - 1 } as Record<string, number>)[key];

  return to === undefined ? undefined : clamp(to, count);
}

/**
 * Where a key leads the readout across a heatmap's cells: along the row as along any
 * other chart's stops, and across the rows, the up and down arrows; held to the grid.
 * With none shown yet, the first cell.
 *
 * @param key - The key pressed
 * @param at - The cell shown, row by row, or -1 for none
 * @param rows - How many rows there are
 * @param columns - How many columns there are
 * @returns The cell to show, or undefined for a key it doesn't take
 */
export function cellTo(key: string, at: number, rows: number, columns: number): number | undefined {
  const by = ({ ArrowDown: 1, ArrowUp: -1 } as Record<string, number>)[key];
  const column = by === undefined ? stepTo(key, at % columns, columns) : at % columns;

  if (column === undefined) {
    return undefined;
  }

  return at < 0 ? 0 : clamp(Math.floor(at / columns) + (by ?? 0), rows) * columns + column;
}

/**
 * Where a key leads a chart's readout: through a heatmap's grid, or along the stops of
 * any other chart.
 *
 * @param chart - The chart
 * @param key - The key pressed
 * @param at - The stop shown, or -1 for none
 * @param count - How many stops there are
 * @returns The stop to show, or undefined for a key it doesn't take
 */
export function keyTo(chart: Chart, key: string, at: number, count: number): number | undefined {
  return chart.form === "heatmap" ? cellTo(key, at, chart.rows.length, chart.columns.length) : stepTo(key, at, count);
}
