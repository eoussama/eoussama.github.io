import type { Chart, Series } from "~/scripts/chart-data";

import { describe, expect, it } from "vitest";

import { cellTo, keyTo, num, REACH, stepTo, stopAt, stopsOf, valueAt } from "~/scripts/chart-data";



const line = (name: string, points: [number, number][]): Series => ({ name, kind: "line", points });
const dots = (name: string, points: [number, number][]): Series => ({ name, kind: "points", points });
const area = (name: string, points: [number, number][]): Series => ({ name, kind: "area", points });
const chart = (series: Series[], labels: { xLabel?: string; yLabel?: string } = {}): Chart => ({ form: "xy", x: [0, 10], y: [0, 10], xLabel: "", yLabel: "", series, ...labels });
const bars: Chart = { form: "bars", categories: ["a", "b", "c", "d"], series: [{ name: "s", values: [1, 2, 3, 4] }, { name: "t", values: [4, 3, 2, 1] }] };
const histogram: Chart = { form: "histogram", x: [0, 10], xLabel: "weight", name: "w", bins: [[0, 2, 5], [2, 6, 7], [6, 10, 1]] };
const heatmap: Chart = { form: "heatmap", xLabel: "x₁", yLabel: "x₂", rows: ["1", "0"], columns: ["0", "0.5", "1"], cells: [[1, 0.5, 0], [0, 0.5, 1]] };
const box = { width: 400, height: 200 };

/**
 * The stops of a chart, each as where it is, its heading, and its rows.
 *
 * @param of - The chart
 * @returns Them, as plain lists
 */
function read(of: Chart): unknown[] {
  return stopsOf(of).map(stop => [stop.across, stop.down, stop.heading, stop.rows.map(row => [row.slot, row.kind, row.name, row.value])]);
}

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

describe("stopsOf", () => {
  describe("a chart on number axes", () => {
    it("stops a chart of lines at every x the data has, across it, with each line's value there", () => {
      const stops = read(chart([line("a", [[0, 0], [2, 2]]), line("b", [[1, 5], [3, 5]])], { xLabel: "z" }));

      expect(stops).toStrictEqual([
        [0, null, "z = 0", [[0, "line", "a", 0]]],
        [0.1, null, "z = 1", [[0, "line", "a", 1], [1, "line", "b", 5]]],
        [0.2, null, "z = 2", [[0, "line", "a", 2], [1, "line", "b", 5]]],
        [0.3, null, "z = 3", [[1, "line", "b", 5]]],
      ]);
    });

    it("reads an area along its line, as a line is", () => {
      expect(read(chart([area("a", [[0, 0], [10, 10]]), line("b", [[5, 1], [10, 1]])]))).toStrictEqual([
        [0, null, "x = 0", [[0, "area", "a", 0]]],
        [0.5, null, "x = 5", [[0, "area", "a", 5], [1, "line", "b", 1]]],
        [1, null, "x = 10", [[0, "area", "a", 10], [1, "line", "b", 1]]],
      ]);
    });

    it("reads points among lines only where a point is", () => {
      expect(read(chart([line("a", [[0, 0], [2, 2]]), dots("b", [[2, 7]])]))).toStrictEqual([
        [0, null, "x = 0", [[0, "line", "a", 0]]],
        [0.2, null, "x = 2", [[0, "line", "a", 2], [1, "points", "b", 7]]],
      ]);
    });

    it("reads nothing between two points among lines, as it would along a line", () => {
      const stops = stopsOf(chart([line("a", [[0, 0], [1, 1], [2, 2]]), dots("b", [[0, 5], [2, 5]])]));

      expect(stops.map(stop => stop.rows.map(row => row.name))).toStrictEqual([["a", "b"], ["a"], ["a", "b"]]);
    });

    it("stops a chart of points at each point, in order across, where it is, by both labels", () => {
      expect(read(chart([dots("a", [[3, 1], [1, 2]]), dots("b", [[2, 3]])], { xLabel: "x₁", yLabel: "x₂" }))).toStrictEqual([
        [0.1, 0.8, "x₁ = 1, x₂ = 2", [[0, "points", "a", null]]],
        [0.2, 0.7, "x₁ = 2, x₂ = 3", [[1, "points", "b", null]]],
        [0.3, 0.9, "x₁ = 3, x₂ = 1", [[0, "points", "a", null]]],
      ]);
    });

    it("stops at each of the points one above another, not once for them all", () => {
      expect(stopsOf(chart([dots("a", [[1, 1], [1, 2]]), dots("b", [[1, 3]])])).map(stop => stop.heading)).toStrictEqual(["x = 1, y = 1", "x = 1, y = 2", "x = 1, y = 3"]);
    });

    it("writes where it is with a true minus sign", () => {
      expect(stopsOf(chart([dots("a", [[-1, -2.5]])]))[0]!.heading).toBe("x = −1, y = −2.5");
    });
  });

  it("stops a bar chart at each category, its middle, with each series' value there", () => {
    expect(read(bars)).toStrictEqual([
      [0.125, null, "a", [[0, "bars", "s", 1], [1, "bars", "t", 4]]],
      [0.375, null, "b", [[0, "bars", "s", 2], [1, "bars", "t", 3]]],
      [0.625, null, "c", [[0, "bars", "s", 3], [1, "bars", "t", 2]]],
      [0.875, null, "d", [[0, "bars", "s", 4], [1, "bars", "t", 1]]],
    ]);
  });

  it("stops a histogram at each bin, its middle, with its range and count", () => {
    expect(read(histogram)).toStrictEqual([
      [0.1, null, "weight, 0 to 2", [[0, "bars", "w", 5]]],
      [0.4, null, "weight, 2 to 6", [[0, "bars", "w", 7]]],
      [0.8, null, "weight, 6 to 10", [[0, "bars", "w", 1]]],
    ]);
    expect(stopsOf({ ...histogram, xLabel: "", x: [-10, 10] })[0]!.heading).toBe("0 to 2");
  });

  it("stops a heatmap at each cell, its middle, row by row, by its column and its row", () => {
    expect(read(heatmap)).toStrictEqual([
      [1 / 6, 0.25, "x₁ = 0, x₂ = 1", [[0, undefined, "", 1]]],
      [0.5, 0.25, "x₁ = 0.5, x₂ = 1", [[0, undefined, "", 0.5]]],
      [5 / 6, 0.25, "x₁ = 1, x₂ = 1", [[0, undefined, "", 0]]],
      [1 / 6, 0.75, "x₁ = 0, x₂ = 0", [[0, undefined, "", 0]]],
      [0.5, 0.75, "x₁ = 0.5, x₂ = 0", [[0, undefined, "", 0.5]]],
      [5 / 6, 0.75, "x₁ = 1, x₂ = 0", [[0, undefined, "", 1]]],
    ]);
    expect(stopsOf({ ...heatmap, xLabel: "", yLabel: "" })[0]!.heading).toBe("column = 0, row = 1");
  });
});

describe("stopAt", () => {
  const lines = chart([line("a", [[0, 0], [5, 5], [10, 10]])]);
  const points = chart([dots("a", [[0, 0], [5, 5], [10, 10]])]);

  it("finds the line's stop nearest across, at any height and any distance", () => {
    expect(stopAt(lines, stopsOf(lines), { x: 110, y: 0 }, box)).toBe(1);
    expect(stopAt(lines, stopsOf(lines), { x: 390, y: 199 }, box)).toBe(2);
    expect(stopAt(lines, stopsOf(lines), { x: 9000, y: 0 }, box)).toBe(2);
  });

  it("keeps the first of two stops as near", () => {
    expect(stopAt(lines, stopsOf(lines), { x: 100, y: 0 }, box)).toBe(0);
  });

  it("finds a point only within reach, both ways", () => {
    // (5, 5) is at 200 across and 100 down.
    expect(stopAt(points, stopsOf(points), { x: 200 + REACH, y: 100 }, box)).toBe(1);
    expect(stopAt(points, stopsOf(points), { x: 200 + REACH + 1, y: 100 }, box)).toBe(-1);
    expect(stopAt(points, stopsOf(points), { x: 200, y: 100 - REACH - 1 }, box)).toBe(-1);
  });

  it("finds none among no stops", () => {
    expect(stopAt(lines, [], { x: 0, y: 0 }, box)).toBe(-1);
    expect(stopAt(points, [], { x: 0, y: 0 }, box)).toBe(-1);
  });

  it("finds the category the pointer is over, and none off the plot", () => {
    expect([0, 99, 100, 399].map(x => stopAt(bars, stopsOf(bars), { x, y: 50 }, box))).toStrictEqual([0, 0, 1, 3]);
    expect([-1, 400].map(x => stopAt(bars, stopsOf(bars), { x, y: 50 }, box))).toStrictEqual([-1, -1]);
  });

  it("finds the bin the pointer is over, from its start up to its end, and none past them", () => {
    // Across 400 pixels from 0 to 10: a unit is 40 of them.
    expect([0, 79, 80, 239, 240, 399].map(x => stopAt(histogram, stopsOf(histogram), { x, y: 0 }, box))).toStrictEqual([0, 0, 1, 1, 2, 2]);
    expect([-1, 400].map(x => stopAt(histogram, stopsOf(histogram), { x, y: 0 }, box))).toStrictEqual([-1, -1]);
  });

  it("finds the cell the pointer is over, row by row, and none off the grid", () => {
    expect(stopAt(heatmap, stopsOf(heatmap), { x: 0, y: 0 }, box)).toBe(0);
    expect(stopAt(heatmap, stopsOf(heatmap), { x: 399, y: 99 }, box)).toBe(2);
    expect(stopAt(heatmap, stopsOf(heatmap), { x: 134, y: 100 }, box)).toBe(4);
    expect([[-1, 50], [400, 50], [50, -1], [50, 200]].map(([x, y]) => stopAt(heatmap, stopsOf(heatmap), { x: x!, y: y! }, box))).toStrictEqual([-1, -1, -1, -1]);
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

describe("cellTo", () => {
  // Three rows of four: the middle row holds cells 4 to 7.
  it("steps along the row, and across the rows", () => {
    expect(cellTo("ArrowRight", 5, 3, 4)).toBe(6);
    expect(cellTo("ArrowLeft", 5, 3, 4)).toBe(4);
    expect(cellTo("ArrowDown", 5, 3, 4)).toBe(9);
    expect(cellTo("ArrowUp", 5, 3, 4)).toBe(1);
  });

  it("goes to either end of the row", () => {
    expect(cellTo("Home", 6, 3, 4)).toBe(4);
    expect(cellTo("End", 5, 3, 4)).toBe(7);
  });

  it("stays within the grid, never wrapping to the next row", () => {
    expect(cellTo("ArrowRight", 7, 3, 4)).toBe(7);
    expect(cellTo("ArrowLeft", 4, 3, 4)).toBe(4);
    expect(cellTo("ArrowUp", 2, 3, 4)).toBe(2);
    expect(cellTo("ArrowDown", 10, 3, 4)).toBe(10);
  });

  it("starts at the first cell, whatever the key", () => {
    for (const key of ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "Home", "End"]) {
      expect(cellTo(key, -1, 3, 4), key).toBe(0);
    }
  });

  it("takes no other key", () => {
    expect(cellTo("Enter", 5, 3, 4)).toBeUndefined();
    expect(cellTo("Enter", -1, 3, 4)).toBeUndefined();
  });
});

describe("keyTo", () => {
  it("steps through a heatmap's grid, and along any other chart's stops", () => {
    expect(keyTo(heatmap, "ArrowDown", 0, 6)).toBe(3);
    expect(keyTo(bars, "ArrowDown", 0, 4)).toBeUndefined();
    expect(keyTo(bars, "ArrowRight", 0, 4)).toBe(1);
  });
});

describe("charts whose axes don't start at 0", () => {
  const shifted = (series: Series[]): Chart => ({ form: "xy", x: [2, 12], y: [-5, 5], xLabel: "", yLabel: "", series });
  const bins: Chart = { form: "histogram", x: [2, 12], xLabel: "", name: "w", bins: [[2, 4, 1], [4, 12, 2]] };

  it("places each stop across and down from the axes' own starts", () => {
    expect(stopsOf(shifted([dots("a", [[7, 0], [4.5, 2.5]])])).map(stop => [stop.across, stop.down])).toStrictEqual([[0.25, 0.25], [0.5, 0.5]]);
    expect(stopsOf(shifted([line("a", [[4.5, 0], [12, 0]])])).map(stop => stop.across)).toStrictEqual([0.25, 1]);
    expect(stopsOf(bins).map(stop => stop.across)).toStrictEqual([0.1, 0.6]);
  });

  it("finds the bin under the pointer from the axis's own start", () => {
    // Across 400 pixels from 2 to 12: a unit is 40 of them, and 4 is at 80.
    expect([0, 79, 80, 399].map(x => stopAt(bins, stopsOf(bins), { x, y: 0 }, box))).toStrictEqual([0, 0, 1, 1]);
  });
});

describe("stopAt, at the edges", () => {
  it("finds no category or cell for a pointer well before the plot", () => {
    expect(stopAt(bars, stopsOf(bars), { x: -150, y: 50 }, box)).toBe(-1);
    expect(stopAt(heatmap, stopsOf(heatmap), { x: -150, y: 50 }, box)).toBe(-1);
    expect(stopAt(heatmap, stopsOf(heatmap), { x: 50, y: -150 }, box)).toBe(-1);
  });

  it("reads a chart of lines and points as lines, at any distance", () => {
    const mixed = chart([line("a", [[0, 0], [10, 10]]), dots("b", [[5, 5]])]);

    // 150 pixels under (5, 5): far out of a point's reach, not a line's.
    expect(stopAt(mixed, stopsOf(mixed), { x: 200, y: 150 }, box)).toBe(1);
  });
});
