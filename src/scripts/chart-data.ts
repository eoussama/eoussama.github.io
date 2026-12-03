/*
 * What a chart's hover readout reads (charts.ts), apart from the page it runs in, so
 * the unit tests can hold it to account: the places it stops at, a line's value between
 * its points, the stop nearest the pointer, and where the arrow keys lead.
 */

export type Series = { name: string; kind: "line" | "points"; points: [number, number][] };

/** A chart as its figure hands it over (lib/prose-charts.ts): its ranges, labels and series. */
export type Chart = { x: [number, number]; y: [number, number]; xLabel: string; yLabel: string; series: Series[] };

/** A series' value at a place the readout stops at. */
export type Row = { slot: number; series: Series; x: number; y: number };

/** How near the pointer comes to a point for it to be read out, in pixels. */
export const REACH = 24;

/** A chart's drawing's own units across and down, which its plot's box stretches. */
export const SIZE = 1000;

const FORMAT = new Intl.NumberFormat("en", { maximumFractionDigits: 4 });

/**
 * A number as the chart writes it, with a true minus sign.
 *
 * @param n - The number
 * @returns Its text
 */
export function num(n: number): string {
  return FORMAT.format(n).replace("-", "−");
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
 * Whether a chart is read off at places across, as lines are, rather than point by point.
 *
 * @param chart - The chart
 * @returns True when it has a line
 */
export function hasLines(chart: Chart): boolean {
  return chart.series.some(series => series.kind === "line");
}

/**
 * The places the readout stops at, in order across: every x the data has a value at,
 * for lines, with every series' value there; every point, for points alone.
 *
 * @param chart - The chart
 * @returns The stops, each the rows it reads out
 */
export function stopsOf(chart: Chart): Row[][] {
  if (!hasLines(chart)) {
    return chart.series.flatMap((series, slot) => series.points.map(([x, y]) => [{ slot, series, x, y }])).sort((a, b) => a[0]!.x - b[0]!.x);
  }

  return [...new Set(chart.series.flatMap(series => series.points.map(p => p[0])))].sort((a, b) => a - b).map(x => chart.series.flatMap((series, slot) => {
    const y = series.kind === "line" ? valueAt(series.points, x) : series.points.find(p => p[0] === x)?.[1] ?? null;

    return y === null ? [] : [{ slot, series, x, y }];
  }));
}

/**
 * The readout's first line: where a line's values are read off, or where a point is.
 *
 * @param chart - The chart
 * @param row - The stop's first row
 * @returns The line
 */
export function heading(chart: Chart, row: Row): string {
  const x = `${chart.xLabel || "x"} = ${num(row.x)}`;

  return hasLines(chart) ? x : `${x}, ${chart.yLabel || "y"} = ${num(row.y)}`;
}

/**
 * The stop nearest the pointer, the first of those as near; for points, only one
 * within reach.
 *
 * @param stops - The stops
 * @param far - How far the pointer is from a stop, in pixels
 * @param lines - Whether the chart has lines, read off at any distance
 * @returns The stop's index, or -1 for none
 */
export function nearest(stops: Row[][], far: (rows: Row[]) => number, lines: boolean): number {
  const distances = stops.map(far);
  const best = distances.indexOf(Math.min(...distances));

  return best >= 0 && (lines || distances[best]! <= REACH) ? best : -1;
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

  return to === undefined ? undefined : Math.min(Math.max(to, 0), count - 1);
}
