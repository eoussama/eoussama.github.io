import type { Chart, Row } from "~/scripts/chart-data";

import { describe, expect, it } from "vitest";

import { hasLines, heading, nearest, num, REACH, stepTo, stopsOf, valueAt } from "~/scripts/chart-data";



const line = (name: string, points: [number, number][]) => ({ name, kind: "line" as const, points });
const dots = (name: string, points: [number, number][]) => ({ name, kind: "points" as const, points });
const chart = (series: Chart["series"], labels: Partial<Chart> = {}): Chart => ({ x: [0, 10], y: [0, 10], xLabel: "", yLabel: "", series, ...labels });

describe("num", () => {
  it("writes a number in English, to four decimals at most", () => {
    expect(num(1234.56789)).toBe("1,234.5679");
    expect(num(0.5)).toBe("0.5");
  });

  it("writes a negative number with a true minus sign", () => {
    expect(num(-2.5)).toBe("−2.5");
  });
});

describe("valueAt", () => {
  const points: [number, number][] = [[0, 0], [2, 4], [4, 0]];

  it("reads a point's own value", () => {
    expect(valueAt(points, 2)).toBe(4);
  });

  it("reads a value between two points off the straight line between them", () => {
    expect(valueAt(points, 1)).toBe(2);
    expect(valueAt(points, 3)).toBe(2);
  });

  it("reads nothing past either end", () => {
    expect(valueAt(points, -1)).toBeNull();
    expect(valueAt(points, 5)).toBeNull();
  });

  it("reads the top of a step that rises straight up", () => {
    expect(valueAt([[0, 0], [1, 0], [1, 1], [2, 1]], 1)).toBe(1);
  });

  it("reads a line that runs right to left too", () => {
    expect(valueAt([[4, 8], [0, 0]], 1)).toBe(2);
  });
});

describe("hasLines", () => {
  it("tells a chart with a line from one of points alone", () => {
    expect(hasLines(chart([dots("a", [[1, 1]]), line("b", [[0, 0], [1, 1]])]))).toBe(true);
    expect(hasLines(chart([dots("a", [[1, 1]])]))).toBe(false);
  });
});

describe("stopsOf", () => {
  it("stops a chart of lines at every x the data has, with each line's value there", () => {
    const a = line("a", [[0, 0], [2, 2]]);
    const b = line("b", [[1, 5], [3, 5]]);
    const stops = stopsOf(chart([a, b]));

    expect(stops.map(rows => rows.map(row => [row.slot, row.x, row.y]))).toEqual([
      [[0, 0, 0]],
      [[0, 1, 1], [1, 1, 5]],
      [[0, 2, 2], [1, 2, 5]],
      [[1, 3, 5]],
    ]);
    expect(stops[1]![1]!.series).toBe(b);
  });

  it("reads points among lines only where a point is", () => {
    const stops = stopsOf(chart([line("a", [[0, 0], [2, 2]]), dots("b", [[2, 7]])]));

    expect(stops.map(rows => rows.map(row => [row.slot, row.y]))).toEqual([[[0, 0]], [[0, 2], [1, 7]]]);
  });

  it("reads nothing between two points among lines, as it would along a line", () => {
    const stops = stopsOf(chart([line("a", [[0, 0], [1, 1], [2, 2]]), dots("b", [[0, 5], [2, 5]])]));

    expect(stops.map(rows => rows.map(row => [row.slot, row.x, row.y]))).toEqual([[[0, 0, 0], [1, 0, 5]], [[0, 1, 1]], [[0, 2, 2], [1, 2, 5]]]);
  });

  it("stops a chart of points at each point, in order across", () => {
    const stops = stopsOf(chart([dots("a", [[3, 1], [1, 2]]), dots("b", [[2, 3]])]));

    expect(stops.map(rows => rows.map(row => [row.slot, row.x, row.y]))).toEqual([[[0, 1, 2]], [[1, 2, 3]], [[0, 3, 1]]]);
  });

  it("stops at each of the points one above another, not once for them all", () => {
    const stops = stopsOf(chart([dots("a", [[1, 1], [1, 2]]), dots("b", [[1, 3]])]));

    expect(stops.map(rows => rows.map(row => [row.slot, row.x, row.y]))).toEqual([[[0, 1, 1]], [[0, 1, 2]], [[1, 1, 3]]]);
  });
});

describe("heading", () => {
  const row = (x: number, y: number): Row => ({ slot: 0, series: dots("a", [[x, y]]), x, y });

  it("names where a chart of lines is read off, by its x label", () => {
    expect(heading(chart([line("a", [[0, 0], [1, 1]])], { xLabel: "z" }), row(1.5, 3))).toBe("z = 1.5");
  });

  it("names where a point is, by both labels", () => {
    expect(heading(chart([dots("a", [[1, 2]])], { xLabel: "x₁", yLabel: "x₂" }), row(1, 2))).toBe("x₁ = 1, x₂ = 2");
  });

  it("falls back on x and y for axes with no label", () => {
    expect(heading(chart([dots("a", [[-1, 2]])]), row(-1, 2))).toBe("x = −1, y = 2");
    expect(heading(chart([line("a", [[0, 0], [1, 1]])]), row(1, 2))).toBe("x = 1");
  });
});

describe("nearest", () => {
  const stops = [[{ x: 0 }], [{ x: 10 }], [{ x: 20 }]] as unknown as Row[][];
  const from = (px: number) => (rows: Row[]) => Math.abs(rows[0]!.x - px);

  it("finds the stop nearest the pointer", () => {
    expect(nearest(stops, from(12), true)).toBe(1);
    expect(nearest(stops, from(19), true)).toBe(2);
  });

  it("keeps the first of two stops as near", () => {
    expect(nearest(stops, from(5), true)).toBe(0);
  });

  it("reads a line off at any distance", () => {
    expect(nearest(stops, from(500), true)).toBe(2);
  });

  it("reads a point only within reach", () => {
    expect(nearest(stops, from(20 + REACH), false)).toBe(2);
    expect(nearest(stops, from(20 + REACH + 1), false)).toBe(-1);
  });

  it("finds none among no stops", () => {
    expect(nearest([], from(0), true)).toBe(-1);
  });
});

describe("stepTo", () => {
  it("steps to the next stop and the one before", () => {
    expect(stepTo("ArrowRight", 1, 4)).toBe(2);
    expect(stepTo("ArrowLeft", 1, 4)).toBe(0);
  });

  it("starts at the first going right, and at the last going left", () => {
    expect(stepTo("ArrowRight", -1, 4)).toBe(0);
    expect(stepTo("ArrowLeft", -1, 4)).toBe(3);
  });

  it("goes to either end", () => {
    expect(stepTo("Home", 2, 4)).toBe(0);
    expect(stepTo("End", 0, 4)).toBe(3);
  });

  it("stays within the stops there are", () => {
    expect(stepTo("ArrowRight", 3, 4)).toBe(3);
    expect(stepTo("ArrowLeft", 0, 4)).toBe(0);
  });

  it("takes no other key", () => {
    expect(stepTo("Enter", 1, 4)).toBeUndefined();
  });
});
