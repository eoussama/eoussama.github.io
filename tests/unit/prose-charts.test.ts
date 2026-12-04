import type { Node, Plugin } from "../satteri";

import { describe, expect, it } from "vitest";

import proseCharts from "~/lib/prose-charts";
import { h } from "~/lib/satteri";

import { printsFiles, setUp, textContent } from "../satteri";



/**
 * The plugin the integration adds to Sätteri.
 *
 * @returns The plugin
 */
function plugin(): Plugin {
  const options = { hastPlugins: [] as unknown[] };

  setUp(proseCharts(), { name: "satteri", options });

  return options.hastPlugins[0] as Plugin;
}


/**
 * Hands a <pre> to the plugin.
 *
 * @param children - What it holds
 * @returns What the plugin makes of it
 */
function visit(...children: Node[]): unknown {
  return plugin().element.visit({ type: "element", tagName: "pre", properties: {}, children }, { textContent });
}

/**
 * Draws a chart's block.
 *
 * @param source - The block's text, or the chart as data (JSON being YAML too)
 * @returns The chart's figure
 */
function draw(source: string | object): Node {
  const text = typeof source === "string" ? source : JSON.stringify(source);

  return visit(h("code", { className: ["language-chart"] }, [text])) as Node;
}

/**
 * The elements inside a node that carry a class, in order.
 *
 * @param node - The node
 * @param className - The class
 * @returns The elements
 */
function find(node: Node, className: string): Node[] {
  const own = ([node.properties?.className ?? []].flat() as string[]).includes(className) ? [node] : [];

  return [...own, ...(node.children ?? []).flatMap(child => find(child, className))];
}

/**
 * The marks' paths of a chart, by class.
 *
 * @param figure - The chart's figure
 * @param className - The marks' class
 * @returns Each path's d
 */
function paths(figure: Node, className: string): unknown[] {
  return find(figure, className).map(path => path.properties!.d);
}

/**
 * The words laid over a chart's plot, by class: each one's text and place.
 *
 * @param figure - The chart's figure
 * @param className - The words' class
 * @returns Each one's text and style
 */
function words(figure: Node, className: string): [string, unknown][] {
  return find(figure, className).map(span => [textContent(span), span.properties!.style]);
}

/**
 * What a chart hands the hover readout.
 *
 * @param figure - The chart's figure
 * @returns Its data
 */
function data(figure: Node): { x: number[]; y: number[]; series: unknown[] } {
  return JSON.parse(figure.properties!.dataChart as string) as { x: number[]; y: number[]; series: unknown[] };
}

/**
 * A line, as a chart's data has it.
 *
 * @param name - Its name
 * @param points - Its points
 * @returns The series
 */
function line(name: string, points: number[][]) {
  return { name, points };
}

/**
 * Points, as a chart's data has them.
 *
 * @param name - Their name
 * @param points - The points
 * @returns The series
 */
function dots(name: string, points: number[][]) {
  return { name, kind: "points", points };
}

/**
 * A chart of the given series, on axes from 0 to 10 unless it says otherwise.
 *
 * @param series - Its series
 * @param rest - Anything else it says
 * @returns The chart, as data
 */
function chart(series: object[], rest: object = {}) {
  return { title: "T", x: { min: 0, max: 10 }, y: { min: 0, max: 10 }, series, ...rest };
}

/**
 * A tick up the side.
 *
 * @param top - Where it is
 * @param label - What it reads
 * @returns Its span
 */
function ty(top: string, label: string): Node {
  return h("span", { className: ["chart-tick", "chart-ty"], style: `top: ${top}` }, [label]);
}

/**
 * A tick along the bottom.
 *
 * @param left - Where it is
 * @param label - What it reads
 * @returns Its span
 */
function tx(left: string, label: string): Node {
  return h("span", { className: ["chart-tick", "chart-tx"], style: `left: ${left}` }, [label]);
}

/**
 * A row of the chart's table.
 *
 * @param cells - Its cells
 * @returns The row
 */
function tr(...cells: string[]): Node {
  return h("tr", {}, cells.map(cell => h("td", {}, [cell])));
}

/**
 * A row of the chart's table, named by its first cell.
 *
 * @param cells - Its cells, its name first
 * @returns The row
 */
function named(...cells: string[]): Node {
  return h("tr", {}, [h("th", {}, [cells[0]!]), ...cells.slice(1).map(cell => h("td", {}, [cell]))]);
}

/**
 * The table of a chart's numbers, out of the box it scrolls in.
 *
 * @param figure - The chart's figure
 * @returns The table
 */
function table(figure: Node): Node {
  return find(figure, "table-box")[0]!.children![0]!;
}

/**
 * A heatmap's rows' names, beside its cells.
 *
 * @param figure - The chart's figure
 * @returns Each one's name and the row it is in
 */
function rowNames(figure: Node): [string, unknown][] {
  return find(figure, "chart-side")[0]!.children!.map(span => [textContent(span), span.properties!.style]);
}

/**
 * What a chart's failure says.
 *
 * @param source - The chart's block, or the chart as data
 * @returns The message
 */
function failure(source: string | object): string {
  try {
    draw(source);
  }
  catch (error) {
    return (error as Error).message;
  }

  throw new Error("The chart was drawn.");
}

describe("proseCharts", () => {
  it("names itself, and adds its plugin to Sätteri's", () => {
    const options = { hastPlugins: ["before"] as unknown[] };

    setUp(proseCharts(), { name: "satteri", options });

    expect(proseCharts().name).toBe("prose-charts");
    expect(options.hastPlugins).toHaveLength(2);
    expect(options.hastPlugins[0]).toBe("before");
    expect((options.hastPlugins[1] as Plugin).name).toBe("chart");
    expect((options.hastPlugins[1] as Plugin).element.filter).toStrictEqual(["pre"]);
  });

  it("fingerprints its files, so the posts are drawn anew when one changes", () => {
    expect(printsFiles(proseCharts())).toBe(true);
  });

  it("fails when Markdown is no longer Sätteri's", () => {
    const message = "prose-charts: Markdown is no longer rendered by Sätteri; port the plugin.";

    expect(() => setUp(proseCharts(), { name: "remark", options: { hastPlugins: [] } })).toThrow(new Error(message));
    expect(() => setUp(proseCharts(), undefined)).toThrow(new Error(message));
  });

  describe("leaves a chart's data out of the code Astro colors", () => {
    /**
     * Astro's highlighting setting, once the integration has set up.
     *
     * @param syntaxHighlight - The setting before, or none
     * @returns The setting after
     */
    function highlight(syntaxHighlight?: unknown): unknown {
      return setUp(proseCharts(), { name: "satteri", options: { hastPlugins: [] } }, syntaxHighlight === undefined ? {} : { syntaxHighlight }).markdown.syntaxHighlight;
    }

    it("adds charts to the languages a setting already leaves out, and keeps the rest of it", () => {
      const before = { type: "shiki", excludeLangs: ["math"] };

      expect(highlight(before)).toStrictEqual({ type: "shiki", excludeLangs: ["math", "chart"] });
      expect(before).toStrictEqual({ type: "shiki", excludeLangs: ["math"] });
      expect(highlight({ type: "prism" })).toStrictEqual({ type: "prism", excludeLangs: ["chart"] });
    });

    it("turns a highlighter named alone into one that leaves charts out", () => {
      expect(highlight("shiki")).toStrictEqual({ type: "shiki", excludeLangs: ["chart"] });
      expect(highlight("prism")).toStrictEqual({ type: "prism", excludeLangs: ["chart"] });
    });

    it("leaves highlighting off where it is off", () => {
      expect(highlight(false)).toBe(false);
      expect(highlight()).toBeUndefined();
    });
  });
});

describe("the chart plugin", () => {
  it("draws one line, on the axes and in the shape the chart gives", () => {
    const source = [
      "title: \"  Sigmoid  \"",
      "x: { label: \" z \" }",
      "y: { label: output, min: 0, max: 1 }",
      "aspect: 1.5",
      "series:",
      "  - name: sigmoid",
      "    points: [[-6, 0], [0, 0.5], [6, 1]]",
    ].join("\n");

    expect(draw(source)).toStrictEqual(h("figure", {
      className: ["chart"],
      dir: "ltr",
      style: "--chart-aspect: 1.5",
      dataChart: "{\"form\":\"xy\",\"x\":[-6,6],\"y\":[0,1],\"xLabel\":\"z\",\"yLabel\":\"output\",\"series\":[{\"name\":\"sigmoid\",\"kind\":\"line\",\"points\":[[-6,0],[0,0.5],[6,1]]}]}",
    }, [
      h("figcaption", { className: ["chart-title"] }, ["Sigmoid"]),
      h("div", { className: ["chart-box"] }, [
        h("span", { className: ["chart-yl"] }, ["output"]),
        h("div", { className: ["chart-plot"], role: "img", ariaLabel: "Sigmoid", tabIndex: 0 }, [
          h("svg", { viewBox: "0 0 1000 1000", preserveAspectRatio: "none", ariaHidden: "true" }, [
            h("path", { className: ["chart-grid"], d: "M0 1000H1000M0 800H1000M0 600H1000M0 400H1000M0 200H1000M0 0H1000M0 0V1000M166.67 0V1000M333.33 0V1000M500 0V1000M666.67 0V1000M833.33 0V1000M1000 0V1000" }),
            h("path", { className: ["chart-axis"], d: "M0 1000H1000" }),
            h("path", { className: ["chart-line"], dataS: "1", d: "M0 1000L500 500L1000 0" }),
            h("path", { className: ["chart-cross"], d: "M0 0V1000" }),
          ]),
          ty("100%", "0"),
          ty("80%", "0.2"),
          ty("60%", "0.4"),
          ty("40%", "0.6"),
          ty("20%", "0.8"),
          ty("0%", "1"),
          tx("0%", "−6"),
          tx("16.67%", "−4"),
          tx("33.33%", "−2"),
          tx("50%", "0"),
          tx("66.67%", "2"),
          tx("83.33%", "4"),
          tx("100%", "6"),
          h("div", { className: ["chart-tip"], ariaHidden: "true", hidden: true }),
        ]),
        h("span", { className: ["chart-xl"] }, ["z"]),
      ]),
      h("details", { className: ["chart-data"] }, [
        h("summary", {}, ["The numbers"]),
        h("div", { className: ["table-box"] }, [
          h("table", { tabIndex: 0, ariaLabel: "Sigmoid" }, [
            h("thead", {}, [h("tr", {}, [h("th", {}, ["z"]), h("th", {}, ["output"])])]),
            h("tbody", {}, [tr("−6", "0"), tr("0", "0.5"), tr("6", "1")]),
          ]),
        ]),
      ]),
    ]));
  });

  it("draws a line and points from their data, with a legend, the line's name at its end, and a table by series", () => {
    expect(draw({ title: "Mixed", series: [line("fit", [[0, 1], [10, 9]]), dots("data", [[2, 3], [8, 7]])] })).toStrictEqual(h("figure", {
      className: ["chart"],
      dir: "ltr",
      dataChart: "{\"form\":\"xy\",\"x\":[0,10],\"y\":[0,10],\"xLabel\":\"\",\"yLabel\":\"\",\"series\":[{\"name\":\"fit\",\"kind\":\"line\",\"points\":[[0,1],[10,9]]},{\"name\":\"data\",\"kind\":\"points\",\"points\":[[2,3],[8,7]]}]}",
    }, [
      h("figcaption", { className: ["chart-title"] }, ["Mixed"]),
      h("div", { className: ["chart-box"] }, [
        h("div", { className: ["chart-plot"], role: "img", ariaLabel: "Mixed", tabIndex: 0 }, [
          h("svg", { viewBox: "0 0 1000 1000", preserveAspectRatio: "none", ariaHidden: "true" }, [
            h("path", { className: ["chart-grid"], d: "M0 1000H1000M0 800H1000M0 600H1000M0 400H1000M0 200H1000M0 0H1000M0 0V1000M200 0V1000M400 0V1000M600 0V1000M800 0V1000M1000 0V1000" }),
            h("path", { className: ["chart-axis"], d: "M0 1000H1000" }),
            h("path", { className: ["chart-line"], dataS: "1", d: "M0 900L1000 100" }),
            h("path", { className: ["chart-ring"], d: "M200 700h0M800 300h0" }),
            h("path", { className: ["chart-dot"], dataS: "2", d: "M200 700h0M800 300h0" }),
            h("path", { className: ["chart-cross"], d: "M0 0V1000" }),
          ]),
          ty("100%", "0"),
          ty("80%", "2"),
          ty("60%", "4"),
          ty("40%", "6"),
          ty("20%", "8"),
          ty("0%", "10"),
          tx("0%", "0"),
          tx("20%", "2"),
          tx("40%", "4"),
          tx("60%", "6"),
          tx("80%", "8"),
          tx("100%", "10"),
          h("span", { className: ["chart-end"], style: "left: 100%; top: 10%" }, ["fit"]),
          h("div", { className: ["chart-tip"], ariaHidden: "true", hidden: true }),
        ]),
      ]),
      h("ul", { className: ["chart-legend"] }, [
        h("li", {}, [h("span", { className: ["chart-key"], dataS: "1", dataKind: "line", ariaHidden: "true" }), "fit"]),
        h("li", {}, [h("span", { className: ["chart-key"], dataS: "2", dataKind: "points", ariaHidden: "true" }), "data"]),
      ]),
      h("details", { className: ["chart-data"] }, [
        h("summary", {}, ["The numbers"]),
        h("div", { className: ["table-box"] }, [
          h("table", { tabIndex: 0, ariaLabel: "Mixed" }, [
            h("thead", {}, [h("tr", {}, [h("th", {}, ["Series"]), h("th", {}, ["x"]), h("th", {}, ["y"])])]),
            h("tbody", {}, [tr("fit", "0", "1"), tr("fit", "10", "9"), tr("data", "2", "3"), tr("data", "8", "7")]),
          ]),
        ]),
      ]),
    ]));
  });

  it("reads a chart's text however Sätteri splits it, and a class given as one name", () => {
    const figure = visit(
      { type: "text", value: "\n" },
      h("code", { className: "language-chart" }, ["title: Split\n", "series: [{ name: a, points: [[0, 0], [1, 1]] }]"]),
    ) as Node;

    expect(figure.children![0]).toStrictEqual(h("figcaption", { className: ["chart-title"] }, ["Split"]));
  });

  it("leaves a code block that isn't a chart alone", () => {
    expect(visit(h("code", { className: ["language-yaml"] }, ["title: T"]))).toBeUndefined();
    expect(visit({ type: "element", tagName: "code", children: [{ type: "text", value: "title: T" }] })).toBeUndefined();
    expect(visit({ type: "text", value: "title: T" })).toBeUndefined();
    expect(visit()).toBeUndefined();
  });

  it("writes numbers in English, with a true minus sign, to four decimals at most", () => {
    const figure = draw(chart([dots("a", [[1234.56789, -2.5]])], { x: { min: 0, max: 2000, ticks: [] }, y: { min: -5, max: 0, ticks: [] } }));

    expect(table(figure).children![1]).toStrictEqual(h("tbody", {}, [tr("1,234.5679", "−2.5")]));
  });

  it("puts the names of the axes beside the plot only when it has them", () => {
    const figure = draw(chart([line("a", [[0, 0], [10, 10]])], { x: { label: "  ", min: 0, max: 10 }, y: { label: "count", min: 0, max: 10 } }));

    expect(find(figure, "chart-box")[0]!.children!.map(child => (child.properties!.className as string[])[0])).toStrictEqual(["chart-yl", "chart-plot"]);
    expect(data(figure)).toMatchObject({ xLabel: "", yLabel: "count" });
    expect(table(figure).children![0]).toStrictEqual(h("thead", {}, [h("tr", {}, [h("th", {}, ["x"]), h("th", {}, ["count"])])]));
  });

  describe("its axes", () => {
    it("ends the bottom one where the data does, and rounds the side one out to clean steps", () => {
      const figure = draw({ title: "T", series: [line("a", [[1, 1], [9, 9]])] });

      expect(data(figure)).toMatchObject({ x: [1, 9], y: [0, 10] });
      expect(words(figure, "chart-tx")).toStrictEqual([["2", "left: 12.5%"], ["4", "left: 37.5%"], ["6", "left: 62.5%"], ["8", "left: 87.5%"]]);
      expect(words(figure, "chart-ty").map(([label]) => label)).toStrictEqual(["0", "2", "4", "6", "8", "10"]);
    });

    it("rounds a range below zero out too", () => {
      const figure = draw({ title: "T", x: { min: 0, max: 1 }, series: [line("a", [[0, -3], [1, 7]])] });

      expect(data(figure).y).toStrictEqual([-4, 8]);
      expect(words(figure, "chart-ty").map(([label]) => label)).toStrictEqual(["−4", "−2", "0", "2", "4", "6", "8"]);
    });

    it("steps by 1, 2 or 5 times a power of ten, whichever is nearest a fifth of the range", () => {
      const steps = [5, 7, 7.5, 15, 16, 20, 35, 36, 40, 0.3].map((top) => {
        const figure = draw({ title: "T", x: { min: 0, max: 1 }, series: [line("a", [[0, 0], [1, top]])] });

        return [data(figure).y[1], words(figure, "chart-ty").map(([label]) => label).join(" ")];
      });

      expect(steps).toStrictEqual([
        [5, "0 1 2 3 4 5"],
        [7, "0 1 2 3 4 5 6 7"],
        [8, "0 2 4 6 8"],
        [16, "0 2 4 6 8 10 12 14 16"],
        [20, "0 5 10 15 20"],
        [20, "0 5 10 15 20"],
        [35, "0 5 10 15 20 25 30 35"],
        [40, "0 10 20 30 40"],
        [40, "0 10 20 30 40"],
        // Rounded out to its last tick exactly, not a hair above it as floating point would.
        [0.3, "0 0.05 0.1 0.15 0.2 0.25 0.3"],
      ]);
    });

    it("keeps a tick at the end of a range its steps don't divide evenly in floating point", () => {
      const figure = draw({ title: "T", y: { min: 0, max: 1 }, series: [line("a", [[0, 0], [0.3, 1]])] });

      expect(words(figure, "chart-tx")).toStrictEqual([
        ["0", "left: 0%"],
        ["0.05", "left: 16.67%"],
        ["0.1", "left: 33.33%"],
        ["0.15", "left: 50%"],
        ["0.2", "left: 66.67%"],
        ["0.25", "left: 83.33%"],
        ["0.3", "left: 100%"],
      ]);
      expect(paths(figure, "chart-grid")[0]).toContain("M0 0V1000M166.67 0V1000M333.33 0V1000M500 0V1000M666.67 0V1000M833.33 0V1000M1000 0V1000");
    });

    it("keeps a tick at the start of a range its steps don't divide evenly in floating point", () => {
      // -0.3 / 0.1 is -2.9999999999999996, a hair over -3.
      const figure = draw({ title: "T", y: { min: 0, max: 1 }, series: [line("a", [[-0.3, 0], [0.3, 1]])] });

      expect(words(figure, "chart-tx").map(([label]) => label)).toStrictEqual(["−0.3", "−0.2", "−0.1", "0", "0.1", "0.2", "0.3"]);
    });

    it("rounds out only the end of the side the chart leaves open", () => {
      const low = draw({ title: "T", y: { min: 1 }, series: [line("a", [[0, 1], [1, 9]])] });
      const high = draw({ title: "T", y: { max: 9.5 }, series: [line("a", [[0, 1], [1, 9]])] });

      expect(data(low).y).toStrictEqual([1, 10]);
      expect(words(low, "chart-ty").map(([label]) => label)).toStrictEqual(["2", "4", "6", "8", "10"]);
      expect(data(high).y).toStrictEqual([0, 9.5]);
      expect(words(high, "chart-ty").map(([label]) => label)).toStrictEqual(["0", "2", "4", "6", "8"]);
    });

    it("opens a range of one value out by one each way", () => {
      const figure = draw({ title: "T", series: [dots("a", [[3, 4]])] });

      expect(data(figure)).toMatchObject({ x: [2, 4], y: [3, 5] });
      expect(words(figure, "chart-tx").map(([label]) => label)).toStrictEqual(["2", "2.5", "3", "3.5", "4"]);
      expect(words(figure, "chart-ty").map(([label]) => label)).toStrictEqual(["3", "3.5", "4", "4.5", "5"]);
      expect(paths(figure, "chart-dot")).toStrictEqual(["M500 500h0"]);
    });

    it("opens a range out by one each way where all the data is at one value", () => {
      const figure = draw({ title: "T", x: { min: 0, max: 1 }, series: [line("a", [[0, 3], [1, 3]])] });

      expect(data(figure).y).toStrictEqual([2, 4]);
      expect(paths(figure, "chart-line")).toStrictEqual(["M0 500L1000 500"]);
    });

    it("takes the chart's own ticks, but only those within the range", () => {
      const figure = draw(chart([line("a", [[0, 0], [10, 10]])], { x: { ticks: [2.5, 7.5] }, y: { min: 0, max: 10, ticks: [-1, 0, 5, 10, 11] } }));

      expect(words(figure, "chart-tx")).toStrictEqual([["2.5", "left: 25%"], ["7.5", "left: 75%"]]);
      expect(words(figure, "chart-ty")).toStrictEqual([["0", "top: 100%"], ["5", "top: 50%"], ["10", "top: 0%"]]);
      expect(paths(figure, "chart-grid")).toStrictEqual(["M0 1000H1000M0 500H1000M0 0H1000M250 0V1000M750 0V1000"]);
    });
  });

  describe("its series", () => {
    it("draws each in its slot, a line as a path and points as dots over rings", () => {
      const figure = draw(chart([dots("a", [[1, 1]]), { ...line("b", [[0, 0], [5, 5], [10, 0]]), kind: "line" }, dots("c", [[2, 8], [4, 6]])]));

      expect(find(figure, "chart-plot")[0]!.children![0]!.children).toStrictEqual([
        h("path", { className: ["chart-grid"], d: "M0 1000H1000M0 800H1000M0 600H1000M0 400H1000M0 200H1000M0 0H1000M0 0V1000M200 0V1000M400 0V1000M600 0V1000M800 0V1000M1000 0V1000" }),
        h("path", { className: ["chart-axis"], d: "M0 1000H1000" }),
        h("path", { className: ["chart-ring"], d: "M100 900h0" }),
        h("path", { className: ["chart-dot"], dataS: "1", d: "M100 900h0" }),
        h("path", { className: ["chart-line"], dataS: "2", d: "M0 1000L500 500L1000 1000" }),
        h("path", { className: ["chart-ring"], d: "M200 200h0M400 400h0" }),
        h("path", { className: ["chart-dot"], dataS: "3", d: "M200 200h0M400 400h0" }),
        h("path", { className: ["chart-cross"], d: "M0 0V1000" }),
      ]);
      expect(find(figure, "chart-key").map(key => [key.properties!.dataS, key.properties!.dataKind])).toStrictEqual([["1", "points"], ["2", "line"], ["3", "points"]]);
      expect(data(figure)).toMatchObject({ series: [{ name: "a", kind: "points" }, { name: "b", kind: "line" }, { name: "c", kind: "points" }] });
    });

    it("names no end of a lone line, nor of points", () => {
      expect(find(draw(chart([line("a", [[0, 0], [10, 10]])])), "chart-end")).toStrictEqual([]);
      expect(find(draw(chart([dots("a", [[0, 0]]), dots("b", [[10, 10]])])), "chart-end")).toStrictEqual([]);
    });

    it("names a line's end over it when the line rises or runs flat into it, and under it when it falls", () => {
      const figure = draw(chart([line("up", [[0, 0], [10, 2]]), line("flat", [[0, 5], [10, 5]]), line("down", [[0, 9], [10, 8]])]));

      expect(find(figure, "chart-end")).toStrictEqual([
        h("span", { className: ["chart-end"], style: "left: 100%; top: 80%" }, ["up"]),
        h("span", { className: ["chart-end"], style: "left: 100%; top: 50%" }, ["flat"]),
        h("span", { className: ["chart-end"], dataBelow: "", style: "left: 100%; top: 20%" }, ["down"]),
      ]);
    });

    it("takes a line's end as its point furthest right, the last of two there, and what comes before it as written", () => {
      const figure = draw(chart([line("step", [[0, 0], [10, 5], [10, 3]]), line("back", [[8, 2], [0, 9]])]));

      expect(words(figure, "chart-end")).toStrictEqual([["step", "left: 100%; top: 70%"], ["back", "left: 80%; top: 80%"]]);
      expect(find(figure, "chart-end").map(end => end.properties!.dataBelow)).toStrictEqual(["", undefined]);
    });

    it("names the ends 90 apart up the side, but not 89", () => {
      const apart = draw(chart([line("a", [[0, 0], [10, 5]]), line("b", [[0, 0], [10, 5.9]])]));
      const close = draw(chart([line("a", [[0, 0], [10, 5]]), line("b", [[0, 0], [10, 5.89]])]));

      expect(paths(apart, "chart-line")).toStrictEqual(["M0 1000L1000 500", "M0 1000L1000 410"]);
      expect(words(apart, "chart-end").map(([name]) => name)).toStrictEqual(["a", "b"]);
      expect(paths(close, "chart-line")).toStrictEqual(["M0 1000L1000 500", "M0 1000L1000 411"]);
      expect(find(close, "chart-end")).toStrictEqual([]);
      expect(find(close, "chart-plot")[0]!.children!.map(child => child.type)).not.toContain("text");
    });

    it("names the ends 250 apart across, but not 249", () => {
      const apart = draw(chart([line("a", [[0, 0], [10, 5]]), line("b", [[0, 0], [7.5, 5]])]));
      const close = draw(chart([line("a", [[0, 0], [10, 5]]), line("b", [[0, 0], [7.51, 5]])]));

      expect(paths(apart, "chart-line")).toStrictEqual(["M0 1000L1000 500", "M0 1000L750 500"]);
      expect(words(apart, "chart-end").map(([name]) => name)).toStrictEqual(["a", "b"]);
      expect(paths(close, "chart-line")).toStrictEqual(["M0 1000L1000 500", "M0 1000L751 500"]);
      expect(find(close, "chart-end")).toStrictEqual([]);
    });

    it("crowds ends only when they are close both ways", () => {
      const level = draw(chart([line("a", [[0, 0], [10, 5]]), line("b", [[0, 5], [2, 5]])]));
      const stacked = draw(chart([line("a", [[0, 0], [10, 1]]), line("b", [[0, 0], [10, 9]])]));

      expect(words(level, "chart-end").map(([name]) => name)).toStrictEqual(["a", "b"]);
      expect(words(stacked, "chart-end").map(([name]) => name)).toStrictEqual(["a", "b"]);
    });

    it("names no end when any two of three crowd, but every end when none do", () => {
      const ends = [[1, 5, 5.5], [5, 1, 5.5], [1, 5, 9]].map(tops => find(draw(chart(tops.map((top, i) => line(`s${i}`, [[0, 0], [10, top]])))), "chart-end").length);

      expect(ends).toStrictEqual([0, 0, 3]);
    });

    it("names ends only among lines, beside points", () => {
      const figure = draw(chart([dots("a", [[10, 5]]), line("b", [[0, 0], [10, 5]])]));

      expect(words(figure, "chart-end")).toStrictEqual([["b", "left: 100%; top: 50%"]]);
    });

    it("takes three series", () => {
      expect(find(draw(chart([line("a", [[0, 0], [1, 1]]), line("b", [[0, 0], [1, 1]]), line("c", [[0, 0], [1, 1]])])), "chart-key")).toHaveLength(3);
    });
  });

  it("sets the chart's shape only when it gives one", () => {
    expect(draw(chart([line("a", [[0, 0], [1, 1]])], { aspect: 0.01 })).properties!.style).toBe("--chart-aspect: 0.01");
    expect(draw(chart([line("a", [[0, 0], [1, 1]])])).properties).not.toHaveProperty("style");
  });

  describe("fails a chart that doesn't read right", () => {
    const series = [line("a", [[0, 0], [1, 1]])];

    it("when its YAML doesn't read", () => {
      // The site's own words, then the YAML parser's, which say where.
      expect(failure("title: [unclosed")).toMatch(/^prose-charts: its YAML doesn't read: .+ at line 1, column 17/);
    });

    it("without a title", () => {
      const message = "prose-charts: a chart needs a title, which its caption and its name for screen readers are.";

      for (const source of ["", "just words", { series }, { title: 5, series }, { title: "   ", series }, { title: "", series: 5 }]) {
        expect(failure(source)).toBe(message);
      }
    });

    it("without one to three series", () => {
      for (const bad of [undefined, "a", {}, [], [...series, ...series, ...series, ...series]]) {
        expect(failure({ title: " T ", series: bad })).toBe("prose-charts: \"T\": a chart has one to 3 series.");
      }
    });

    it("with a series that has no name", () => {
      expect(failure({ title: "T", series: [null] })).toBe("prose-charts: \"T\": series 1 needs a name.");
      expect(failure({ title: "T", series: [...series, { points: [[0, 0], [1, 1]] }] })).toBe("prose-charts: \"T\": series 2 needs a name.");
      expect(failure({ title: "T", series: [{ name: "  ", points: [[0, 0], [1, 1]] }] })).toBe("prose-charts: \"T\": series 1 needs a name.");
      // A name has to be words or a number: not a switch, nor a list.
      expect(failure({ title: "T", series: [{ name: true, points: [[0, 0], [1, 1]] }] })).toBe("prose-charts: \"T\": series 1 needs a name.");
      expect(failure({ title: "T", series: [{ name: [1], points: [[0, 0], [1, 1]] }] })).toBe("prose-charts: \"T\": series 1 needs a name.");
    });

    it("but names a series by a number as it is written, in any form", () => {
      const figure = draw("title: T\nx: { min: 0, max: 1 }\nseries:\n  - { name: 2024, points: [[0, 0], [1, 1]] }\n  - { name: 3.10, points: [[0, 1], [1, 0]] }\n  - { name: -1e-7, kind: points, points: [[0, 0]] }");
      const bars = draw("title: T\ncategories: [a]\nseries: [{ name: 1.50, values: [1] }, { name: b, values: [2] }]");

      expect(textContent(find(figure, "chart-legend")[0]!)).toBe("20243.10−1e−7");
      expect(data(figure).series.map(one => (one as { name: string }).name)).toStrictEqual(["2024", "3.10", "−1e−7"]);
      expect(data(bars).series).toStrictEqual([{ name: "1.50", values: [1] }, { name: "b", values: [2] }]);
    });

    it("with a series neither a line, points nor an area", () => {
      expect(failure({ title: "T", series: [{ name: "a", kind: "pie", points: [[0, 0], [1, 1]] }] })).toBe("prose-charts: \"T\": \"a\" is a line, points or an area, not pie.");
      expect(failure({ title: "T", series: [{ name: "a", kind: null, points: [[0, 0], [1, 1]] }] })).toBe("prose-charts: \"T\": \"a\" is a line, points or an area, not null.");
    });

    it("with a series that says what a line doesn't take", () => {
      expect(failure({ title: "T", series: [{ name: "a", kind: "bars", points: [[0, 0], [1, 1]] }] })).toBe("prose-charts: \"T\": \"a\" is a line, points or an area, not bars.");
      expect(failure({ title: "T", series: [{ name: "a", values: [1, 2] }] })).toBe("prose-charts: \"T\": \"a\" takes no \"values\", only name, kind and points.");
      // A comma left unquoted in the braces ends the name, and the rest is a key.
      expect(failure("title: T\nseries: [{ name: weights, at 4 bits, points: [[0, 0], [1, 1]] }]")).toBe("prose-charts: \"T\": \"weights\" takes no \"at 4 bits\", only name, kind and points.");
    });

    it("with points that aren't [x, y] pairs of numbers, or a line or an area of one point", () => {
      const message = "prose-charts: \"T\": \"a\" needs its points as [x, y] pairs of numbers, two at least for a line or an area.";

      expect(failure({ title: "T", series: [{ name: "a", kind: "area", points: [[0, 0]] }] })).toBe(message);
      const bad = [
        { name: "a" },
        { name: "a", points: 5 },
        { name: "a", points: [[0, 0]] },
        { name: "a", kind: "line", points: [[0, 0]] },
        { name: "a", kind: "points", points: [] },
        { name: "a", points: [[0, 0], 5] },
        { name: "a", points: [[0, 0], null] },
        { name: "a", points: [[0, 0], [1]] },
        { name: "a", points: [[0, 0], [1, 1, 1]] },
        { name: "a", points: [[0, 0], ["1", 1]] },
        { name: "a", points: [[0, 0], [1, null]] },
      ];

      for (const one of bad) {
        expect(failure({ title: "T", series: [one] })).toBe(message);
      }

      expect(failure("title: T\nseries: [{ name: a, points: [[0, 0], [1, .inf]] }]")).toBe(message);
      expect(failure("title: T\nseries: [{ name: a, points: [[0, 0], [.nan, 1]] }]")).toBe(message);
    });

    it("with an axis that isn't numbers", () => {
      const bad = [
        ["x", 5],
        ["x", "wide"],
        ["y", { min: "low" }],
        ["y", { max: "high" }],
        ["x", { ticks: 5 }],
        ["x", { ticks: [0, "one"] }],
        ["x", null],
        ["y", [0, 1]],
        ["y", { label: 2024 }],
      ] as const;

      for (const [key, axis] of bad) {
        expect(failure({ title: "T", series, [key]: axis })).toBe(`prose-charts: "T": its ${key} axis takes a label, a min, a max and ticks, all but the label numbers.`);
      }

      expect(failure("title: T\ny: { max: .inf }\nseries: [{ name: a, points: [[0, 0], [1, 1]] }]")).toBe("prose-charts: \"T\": its y axis takes a label, a min, a max and ticks, all but the label numbers.");
    });

    it("with an axis that says what an axis doesn't take", () => {
      expect(failure({ title: "T", series, x: { label: "a", step: 1 } })).toBe("prose-charts: \"T\": its x axis takes no \"step\", only label, min, max and ticks.");
      // A comma left unquoted in the braces ends the label, and the rest is a key.
      expect(failure("title: T\nx: { label: tokens (1K is 1,024) }\nseries: [{ name: a, points: [[0, 0], [1, 1]] }]")).toBe("prose-charts: \"T\": its x axis takes no \"024)\", only label, min, max and ticks.");
    });

    it("with an axis that runs backwards, or nowhere", () => {
      const message = (key: string, from: string, to: string) => `prose-charts: "T": its ${key} axis runs from ${from} to ${to}: its min has to be below its max.`;

      expect(failure({ title: "T", series, x: { min: 6, max: -6 } })).toBe(message("x", "6", "−6"));
      expect(failure({ title: "T", series, y: { min: 3, max: 3 } })).toBe(message("y", "3", "3"));
      // One end given, the other read off data that lies beyond it.
      expect(failure({ title: "T", series, y: { min: 5 } })).toBe(message("y", "5", "1"));
      expect(failure({ title: "T", series, x: { max: -1 } })).toBe(message("x", "0", "−1"));
      // One end given, at the one value all the data is at: it isn't opened out.
      expect(failure({ title: "T", series: [line("a", [[0, 3], [1, 3]])], y: { min: 3 } })).toBe(message("y", "3", "3"));
      expect(failure({ title: "T", series: [line("a", [[0, 3], [1, 3]])], y: { max: 3 } })).toBe(message("y", "3", "3"));
    });

    it("with an aspect that isn't a number above 0", () => {
      for (const aspect of [0, -1, "wide"]) {
        expect(failure({ title: "T", series, aspect })).toBe("prose-charts: \"T\": its aspect is its width over its height, a number above 0.");
      }

      expect(failure("title: T\naspect: .inf\nseries: [{ name: a, points: [[0, 0], [1, 1]] }]")).toBe("prose-charts: \"T\": its aspect is its width over its height, a number above 0.");
    });
  });
});

describe("a chart of any form", () => {
  it("fails on what its form doesn't take, naming what it does", () => {
    expect(failure(chart([line("a", [[0, 0], [1, 1]])], { horizontal: true }))).toBe("prose-charts: \"T\": a chart takes no \"horizontal\", only title, x, y, aspect, series and stacked.");
    expect(failure({ title: "T", categories: ["a"], series: [{ name: "s", values: [1] }], range: [0, 1] })).toBe("prose-charts: \"T\": a bar chart takes no \"range\", only title, x, y, aspect, categories, series, stacked and horizontal.");
    expect(failure(histogram([[0, 1, 1]], { stacked: true }))).toBe("prose-charts: \"T\": a histogram takes no \"stacked\", only title, x, y, aspect and bins.");
    expect(failure({ title: "T", rows: ["a"], columns: ["b"], cells: [[1]], range: [0, 1], series: [] })).toBe("prose-charts: \"T\": a heatmap takes no \"series\", only title, x, y, aspect, rows, columns, cells and range.");
  });

  it("fails on a switch that isn't true or false", () => {
    expect(failure(chart([{ name: "a", kind: "area", points: [[0, 0], [1, 1]] }], { stacked: "yes" }))).toBe("prose-charts: \"T\": its stacked is true or false.");
    expect(failure({ title: "T", categories: ["a"], series: [{ name: "s", values: [1] }], horizontal: 1 })).toBe("prose-charts: \"T\": its horizontal is true or false.");
  });

  it("takes a switch set to false as off", () => {
    const figure = draw({ title: "T", categories: ["a"], series: [{ name: "s", values: [1] }], horizontal: false, stacked: false });

    expect(find(figure, "chart-band")[0]!.children).toStrictEqual([bar("1", "height: 100%")]);
  });
});

describe("an area", () => {
  it("washes the space under its line down to 0, which its axis then shows", () => {
    const figure = draw({ title: "T", x: { min: 0, max: 10 }, series: [{ name: "a", kind: "area", points: [[0, 2], [10, 6]] }] });

    expect(paths(figure, "chart-fill")).toStrictEqual(["M0 666.67L1000 0L1000 1000L0 1000Z"]);
    expect(paths(figure, "chart-line")).toStrictEqual(["M0 666.67L1000 0"]);
    expect(find(figure, "chart-fill")[0]!.properties!.dataS).toBe("1");
    expect(data(figure).y).toStrictEqual([0, 6]);
  });

  it("washes down to the bottom of an axis above 0, and up to the top of one below it", () => {
    const above = draw({ title: "T", x: { min: 0, max: 10 }, y: { min: 2, max: 6 }, series: [{ name: "a", kind: "area", points: [[0, 4], [10, 6]] }] });
    const below = draw({ title: "T", x: { min: 0, max: 10 }, y: { min: -10, max: -2 }, series: [{ name: "a", kind: "area", points: [[0, -6], [10, -4]] }] });

    expect(paths(above, "chart-fill")).toStrictEqual(["M0 500L1000 0L1000 1000L0 1000Z"]);
    expect(paths(below, "chart-fill")).toStrictEqual(["M0 500L1000 250L1000 0L0 0Z"]);
  });

  it("lies under every line and point, whatever order the series come in", () => {
    const figure = draw(chart([line("l", [[0, 1], [10, 1]]), { name: "a", kind: "area", points: [[0, 2], [10, 2]] }, dots("p", [[5, 5]])]));
    const order = find(figure, "chart-plot")[0]!.children![0]!.children!.map(mark => (mark.properties!.className as string[])[0]);

    expect(order).toStrictEqual(["chart-grid", "chart-axis", "chart-fill", "chart-line", "chart-line", "chart-ring", "chart-dot", "chart-cross"]);
  });

  it("stacks on the areas before it, its line along the top, its values its own", () => {
    const figure = draw(chart([{ name: "a", kind: "area", points: [[0, 1], [10, 3]] }, { name: "b", kind: "area", points: [[0, 2], [10, 2]] }], { stacked: true }));

    expect(paths(figure, "chart-fill")).toStrictEqual(["M0 900L1000 700L1000 1000L0 1000Z", "M0 700L1000 500L1000 700L0 900Z"]);
    expect(paths(figure, "chart-line")).toStrictEqual(["M0 900L1000 700", "M0 700L1000 500"]);
    expect(words(figure, "chart-end")).toStrictEqual([["a", "left: 100%; top: 70%"], ["b", "left: 100%; top: 50%"]]);
    expect(data(figure).series).toStrictEqual([
      { name: "a", kind: "area", points: [[0, 1], [10, 3]] },
      { name: "b", kind: "area", points: [[0, 2], [10, 2]] },
    ]);
    expect(table(figure).children![1]).toStrictEqual(h("tbody", {}, [tr("a", "0", "1"), tr("a", "10", "3"), tr("b", "0", "2"), tr("b", "10", "2")]));
  });

  it("rounds a stacked axis out over the stack's top", () => {
    const figure = draw({ title: "T", x: { min: 0, max: 10 }, stacked: true, series: [{ name: "a", kind: "area", points: [[0, 4], [10, 4]] }, { name: "b", kind: "area", points: [[0, 0.5], [10, 3.2]] }] });

    expect(data(figure).y).toStrictEqual([0, 8]);
  });

  it("is keyed in the legend as an area", () => {
    const figure = draw(chart([{ name: "a", kind: "area", points: [[0, 1], [10, 3]] }, line("b", [[0, 2], [10, 2]])]));

    expect(find(figure, "chart-key").map(key => key.properties!.dataKind)).toStrictEqual(["area", "line"]);
  });

  it("fails a stack with anything but areas in it", () => {
    expect(failure(chart([{ name: "a", kind: "area", points: [[0, 1], [10, 3]] }, line("b", [[0, 2], [10, 2]])], { stacked: true }))).toBe("prose-charts: \"T\": only areas stack, so every series of a stacked chart is one.");
  });

  it("fails a stack whose areas aren't at the same places across", () => {
    const message = "prose-charts: \"T\": stacked areas need their points at the same places across, in the same order.";
    const a = { name: "a", kind: "area", points: [[0, 1], [10, 3]] };

    expect(failure(chart([a, { name: "b", kind: "area", points: [[0, 1], [9, 3]] }], { stacked: true }))).toBe(message);
    expect(failure(chart([a, { name: "b", kind: "area", points: [[0, 1], [5, 2], [10, 3]] }], { stacked: true }))).toBe(message);
    expect(failure(chart([a, { name: "b", kind: "area", points: [[10, 3], [0, 1]] }], { stacked: true }))).toBe(message);
  });
});

/**
 * A bar chart of two categories, a and b.
 *
 * @param series - Its series
 * @param rest - Anything else it says
 * @returns The chart, as data
 */
function bars(series: object[], rest: object = {}) {
  return { title: "T", categories: ["a", "b"], series, ...rest };
}

/**
 * A bar standing up, as drawn.
 *
 * @param s - Its series' slot
 * @param style - Its style
 * @returns The bar
 */
function bar(s: string, style: string): Node {
  return h("div", { className: ["chart-bar"], dataS: s, style });
}

describe("a bar chart", () => {
  it("stands a bar up for each category, on an axis from 0, rounded out", () => {
    const figure = draw(bars([{ name: "s", values: [2, 4] }], { x: { label: "file" }, y: { label: "bits" } }));

    expect(find(figure, "chart-band")).toStrictEqual([
      h("div", { className: ["chart-band"], dataMark: "", style: "left: 0%; width: 50%" }, [bar("1", "height: 50%")]),
      h("div", { className: ["chart-band"], dataMark: "", style: "left: 50%; width: 50%" }, [bar("1", "height: 100%")]),
    ]);
    expect(paths(figure, "chart-grid")).toStrictEqual(["M0 1000H1000M0 750H1000M0 500H1000M0 250H1000M0 0H1000"]);
    expect(words(figure, "chart-ty").map(([label]) => label)).toStrictEqual(["0", "1", "2", "3", "4"]);
    expect(find(figure, "chart-names")).toStrictEqual([h("div", { className: ["chart-names"], ariaHidden: "true" }, [h("span", { className: ["chart-name"] }, ["a"]), h("span", { className: ["chart-name"] }, ["b"])])]);
    // Under the plot in a row of their own, over the axis's name.
    expect(find(figure, "chart-box")[0]!.children!.map(child => (child.properties!.className as string[])[0])).toStrictEqual(["chart-yl", "chart-plot", "chart-names", "chart-xl"]);
    expect(find(figure, "chart-cross")).toStrictEqual([]);
    expect(find(figure, "chart-legend")).toStrictEqual([]);
    expect(words(figure, "chart-xl")).toStrictEqual([["file", undefined]]);
    expect(words(figure, "chart-yl")).toStrictEqual([["bits", undefined]]);
  });

  it("hands the readout its categories and series", () => {
    expect(draw(bars([{ name: "s", values: [2, 4] }])).properties!.dataChart).toBe("{\"form\":\"bars\",\"categories\":[\"a\",\"b\"],\"series\":[{\"name\":\"s\",\"values\":[2,4]}]}");
  });

  it("stands the series side by side in each category, and names them in a legend", () => {
    const figure = draw(bars([{ name: "s", values: [2, 4] }, { name: "t", values: [1, 0] }]));

    expect(find(figure, "chart-band").map(band => band.children)).toStrictEqual([[bar("1", "height: 50%"), bar("2", "height: 25%")], [bar("1", "height: 100%"), bar("2", "height: 0%")]]);
    expect(find(figure, "chart-key").map(key => [key.properties!.dataS, key.properties!.dataKind])).toStrictEqual([["1", "bars"], ["2", "bars"]]);
  });

  it("stacks the series, the first at the bottom, leaving out a part of 0", () => {
    const figure = draw(bars([{ name: "s", values: [1, 2] }, { name: "t", values: [3, 0] }], { stacked: true }));

    expect(find(figure, "chart-band").map(band => band.children)).toStrictEqual([
      [h("div", { className: ["chart-stack"] }, [bar("1", "bottom: 0%; height: 25%"), bar("2", "bottom: 25%; height: 75%")])],
      [h("div", { className: ["chart-stack"] }, [bar("1", "bottom: 0%; height: 50%")])],
    ]);
    expect(data(figure)).toMatchObject({ categories: ["a", "b"] });
  });

  it("trims its series' names, in the legend, the table and the readout", () => {
    const figure = draw(bars([{ name: " s ", values: [2, 4] }, { name: "t ", values: [1, 0] }]));

    expect(textContent(find(figure, "chart-legend")[0]!)).toBe("st");
    expect(table(figure).children![0]).toStrictEqual(h("thead", {}, [h("tr", {}, [h("th", {}, ["Category"]), h("th", {}, ["s"]), h("th", {}, ["t"])])]));
    expect(data(figure).series).toStrictEqual([{ name: "s", values: [2, 4] }, { name: "t", values: [1, 0] }]);
  });

  it("names the categories by numbers as they are written", () => {
    expect(words(draw({ title: "T", categories: [2023, -1.5, " c "], series: [{ name: "s", values: [1, 1, 1] }] }), "chart-name").map(([name]) => name)).toStrictEqual(["2023", "−1.5", "c"]);
    // As the YAML has them, not as their numbers would be written again.
    const versions = draw("title: T\ncategories: [3.8, 3.10, 1e3, -1e-7, linux-1.2]\nseries: [{ name: s, values: [1, 1, 1, 1, 1] }]");

    expect(words(versions, "chart-name").map(([name]) => name)).toStrictEqual(["3.8", "3.10", "1e3", "−1e−7", "linux-1.2"]);
    expect(data(versions)).toMatchObject({ categories: ["3.8", "3.10", "1e3", "−1e−7", "linux-1.2"] });
  });

  it("names a heatmap's rows and columns by numbers as they are written", () => {
    const figure = draw("title: T\nrows: [1.0, 0.50]\ncolumns: [0.10, 2]\ncells: [[0, 1], [1, 0]]");

    expect(rowNames(figure).map(([name]) => name)).toStrictEqual(["1.0", "0.50"]);
    expect(words(figure, "chart-tx").map(([name]) => name)).toStrictEqual(["0.10", "2"]);
  });

  it("lists the values by category, with a column for each series where there are more than one", () => {
    const one = draw(bars([{ name: "s", values: [2, 4] }], { x: { label: "file" }, y: { label: "bits" } }));
    const two = draw(bars([{ name: "s", values: [2, 4] }, { name: "t", values: [1, 0.5] }]));
    const head = (figure: Node) => table(figure).children![0];
    const body = (figure: Node) => table(figure).children![1];

    expect(head(one)).toStrictEqual(h("thead", {}, [h("tr", {}, [h("th", {}, ["file"]), h("th", {}, ["bits"])])]));
    expect(body(one)).toStrictEqual(h("tbody", {}, [named("a", "2"), named("b", "4")]));
    expect(head(two)).toStrictEqual(h("thead", {}, [h("tr", {}, [h("th", {}, ["Category"]), h("th", {}, ["s"]), h("th", {}, ["t"])])]));
    expect(body(two)).toStrictEqual(h("tbody", {}, [named("a", "2", "1"), named("b", "4", "0.5")]));
    expect(head(draw(bars([{ name: "s", values: [2, 4] }])))).toStrictEqual(h("thead", {}, [h("tr", {}, [h("th", {}, ["Category"]), h("th", {}, ["Value"])])]));
  });

  describe("across", () => {
    /**
     * A bar running across, with its value at its tip, as drawn.
     *
     * @param s - Its series' slot
     * @param w - Its length, as a share of the room
     * @param value - Its value
     * @returns The bar
     */
    function across(s: string, w: string, value: string): Node {
      return h("div", { className: ["chart-across"] }, [h("div", { className: ["chart-bar"], dataS: s, style: `--w: ${w}` }), h("span", { className: ["chart-value"] }, [value])]);
    }

    it("runs a bar across for each category, its value at its tip, with no readout", () => {
      const figure = draw(bars([{ name: "s", values: [2, 4] }], { horizontal: true, x: { label: "bits" }, y: { label: "file" } }));

      expect(find(figure, "chart-rows")).toStrictEqual([h("div", { className: ["chart-rows"], role: "img", ariaLabel: "T" }, [
        h("div", { className: ["chart-row"] }, [h("span", { className: ["chart-name"] }, ["a"]), h("div", { className: ["chart-track"] }, [across("1", "0.5", "2")])]),
        h("div", { className: ["chart-row"] }, [h("span", { className: ["chart-name"] }, ["b"]), h("div", { className: ["chart-track"] }, [across("1", "1", "4")])]),
      ])]);
      expect(figure.properties).not.toHaveProperty("dataChart");
      expect(find(figure, "chart-plot")).toStrictEqual([]);
      expect(words(figure, "chart-xl")).toStrictEqual([["bits", undefined]]);
      expect(words(figure, "chart-yl")).toStrictEqual([["file", undefined]]);
      expect(table(figure).children![0]).toStrictEqual(h("thead", {}, [h("tr", {}, [h("th", {}, ["file"]), h("th", {}, ["bits"])])]));
    });

    it("runs the series one under another in each category", () => {
      const figure = draw(bars([{ name: "s", values: [2, 4] }, { name: "t", values: [1, 0] }], { horizontal: true }));

      expect(find(figure, "chart-track").map(track => track.children)).toStrictEqual([[across("1", "0.5", "2"), across("2", "0.25", "1")], [across("1", "1", "4"), across("2", "0", "0")]]);
    });

    it("fails on ticks or an aspect, which bars across don't draw", () => {
      const message = "prose-charts: \"T\": bars across take no ticks and no aspect: each has its value at its tip, and each row is as tall as its bars.";

      expect(failure(bars([{ name: "s", values: [2, 4] }], { horizontal: true, x: { ticks: [0, 2, 4] } }))).toBe(message);
      expect(failure(bars([{ name: "s", values: [2, 4] }], { horizontal: true, aspect: 2 }))).toBe(message);
      expect(find(draw(bars([{ name: "s", values: [2, 4] }], { x: { max: 8 }, horizontal: true })), "chart-bar").map(one => one.properties!.style)).toStrictEqual(["--w: 0.25", "--w: 0.5"]);
    });

    it("stacks the series end to end, the stack's total at its tip", () => {
      const figure = draw(bars([{ name: "s", values: [1, 2] }, { name: "t", values: [3, 0] }], { horizontal: true, stacked: true }));

      expect(find(figure, "chart-track").map(track => track.children)).toStrictEqual([
        [h("div", { className: ["chart-across"] }, [h("div", { className: ["chart-stack"], style: "--w: 1" }, [bar("1", "width: 25%"), bar("2", "width: 75%")]), h("span", { className: ["chart-value"] }, ["4"])])],
        [h("div", { className: ["chart-across"] }, [h("div", { className: ["chart-stack"], style: "--w: 0.5" }, [bar("1", "width: 100%")]), h("span", { className: ["chart-value"] }, ["2"])])],
      ]);
    });
  });

  describe("fails", () => {
    it("without one to twelve categories, each a name", () => {
      for (const categories of [null, "a", [], [""], ["a", null], ["a", true], Array.from({ length: 13 }, (_, i) => `c${i}`)]) {
        expect(failure({ title: "T", categories, series: [{ name: "s", values: [1] }] })).toBe("prose-charts: \"T\": its categories are one to 12 names.");
      }
    });

    it("without one to three series", () => {
      expect(failure(bars([]))).toBe("prose-charts: \"T\": a bar chart has one to 3 series.");
      expect(failure(bars(Array.from({ length: 4 }, (_, i) => ({ name: `s${i}`, values: [1, 1] }))))).toBe("prose-charts: \"T\": a bar chart has one to 3 series.");
    });

    it("with a series that says what bars don't take", () => {
      expect(failure(bars([{ name: "s", kind: "line", values: [1, 1] }]))).toBe("prose-charts: \"T\": \"s\" takes no \"kind\", only name and values.");
      expect(failure(bars([{ name: " s ", values: [1, 1], points: [[0, 0]] }]))).toBe("prose-charts: \"T\": \"s\" takes no \"points\", only name and values.");
    });

    it("without a value from 0 up for each category", () => {
      for (const values of [undefined, [1], [1, 2, 3], [1, -1], [1, "2"], [1, null]]) {
        expect(failure(bars([{ name: "s", values }]))).toBe("prose-charts: \"T\": \"s\" needs a value for each category, a number from 0 up.");
      }
    });

    it("with a range, or ticks, along the categories", () => {
      expect(failure(bars([{ name: "s", values: [1, 1] }], { x: { min: 0 } }))).toBe("prose-charts: \"T\": its x axis runs along its categories' names, so it takes only a label.");
      expect(failure(bars([{ name: "s", values: [1, 1] }], { horizontal: true, y: { ticks: [1] } }))).toBe("prose-charts: \"T\": its y axis runs along its categories' names, so it takes only a label.");
      expect(failure(bars([{ name: "s", values: [1, 1] }], { x: { max: 1 } }))).toBe("prose-charts: \"T\": its x axis runs along its categories' names, so it takes only a label.");
    });

    it("with bars that don't start at 0", () => {
      expect(failure(bars([{ name: "s", values: [1, 1] }], { y: { min: 1 } }))).toBe("prose-charts: \"T\": bars start at 0, and so does its y axis.");
      expect(failure(bars([{ name: "s", values: [1, 1] }], { horizontal: true, x: { min: -1 } }))).toBe("prose-charts: \"T\": bars start at 0, and so does its x axis.");
    });

    it("with a bar past its axis's max, a stack counted whole", () => {
      expect(failure(bars([{ name: "s", values: [2, 4] }], { y: { max: 3 } }))).toBe("prose-charts: \"T\": its y axis stops at 3, below its tallest bar, at 4.");
      expect(failure(bars([{ name: "s", values: [2, 1] }, { name: "t", values: [2, 1] }], { stacked: true, y: { max: 3.5 } }))).toBe("prose-charts: \"T\": its y axis stops at 3.5, below its tallest bar, at 4.");
      expect(find(draw(bars([{ name: "s", values: [2, 4] }], { y: { min: 0, max: 4 } })), "chart-bar")).toHaveLength(2);
    });
  });
});

/**
 * A histogram.
 *
 * @param bins - Its bins
 * @param rest - Anything else it says
 * @returns The chart, as data
 */
function histogram(bins: unknown, rest: object = {}) {
  return { title: "T", bins, ...rest };
}

describe("a histogram", () => {
  it("lays its bins side by side along a number axis that ends where they do", () => {
    const figure = draw(histogram([[0, 1, 2], [1, 2, 4], [2, 4, 1]]));
    const bin = (style: string) => h("div", { className: ["chart-bin"], dataMark: "", dataS: "1", style });

    expect(find(figure, "chart-bin")).toStrictEqual([bin("left: 0%; width: 25%; height: 50%"), bin("left: 25%; width: 25%; height: 100%"), bin("left: 50%; width: 50%; height: 25%")]);
    expect(words(figure, "chart-tx").map(([label]) => label)).toStrictEqual(["0", "1", "2", "3", "4"]);
    expect(paths(figure, "chart-grid")).toStrictEqual(["M0 1000H1000M0 750H1000M0 500H1000M0 250H1000M0 0H1000"]);
    expect(find(figure, "chart-legend")).toStrictEqual([]);
    expect(figure.properties!.dataChart).toBe("{\"form\":\"histogram\",\"x\":[0,4],\"xLabel\":\"\",\"name\":\"count\",\"bins\":[[0,1,2],[1,2,4],[2,4,1]]}");
  });

  it("lists each bin's range and count", () => {
    const figure = draw(histogram([[0, 0.5, 2], [0.5, 1, 4]], { y: { label: "weights" } }));

    expect(data(figure)).toMatchObject({ name: "weights" });
    expect(table(figure)).toStrictEqual(h("table", { tabIndex: 0, ariaLabel: "T" }, [
      h("thead", {}, [h("tr", {}, [h("th", {}, ["From"]), h("th", {}, ["To"]), h("th", {}, ["weights"])])]),
      h("tbody", {}, [tr("0", "0.5", "2"), tr("0.5", "1", "4")]),
    ]));
    expect(table(draw(histogram([[0, 1, 1]]))).children![0]).toStrictEqual(h("thead", {}, [h("tr", {}, [h("th", {}, ["From"]), h("th", {}, ["To"]), h("th", {}, ["Count"])])]));
  });

  it("takes the max and the ticks it gives up the side", () => {
    const figure = draw(histogram([[0, 1, 2], [1, 2, 4]], { y: { max: 10, ticks: [0, 5, 10] } }));

    expect(find(figure, "chart-bin").map(bin => bin.properties!.style)).toStrictEqual(["left: 0%; width: 50%; height: 20%", "left: 50%; width: 50%; height: 40%"]);
    expect(words(figure, "chart-ty")).toStrictEqual([["0", "top: 100%"], ["5", "top: 50%"], ["10", "top: 0%"]]);
  });

  it("takes an x axis wider than its bins", () => {
    expect(data(draw(histogram([[0, 1, 1]], { x: { min: -1, max: 2 } }))).x).toStrictEqual([-1, 2]);
  });

  describe("fails", () => {
    it("with series", () => {
      expect(failure(histogram([[0, 1, 1]], { series: [] }))).toBe("prose-charts: \"T\": a histogram takes no \"series\", only title, x, y, aspect and bins.");
    });

    it("without bins from where the last one ends, each from below its to, with a count from 0 up", () => {
      for (const bins of [null, 5, [], [[0, 1]], [[0, 1, 1, 1]], [[1, 1, 1]], [[1, 0, 1]], [[0, 1, -1]], [[0, 1, 1], [2, 3, 1]], [[0, 1, "1"]]]) {
        expect(failure(histogram(bins))).toBe("prose-charts: \"T\": its bins are [from, to, count], each from where the last one ends, its count from 0 up.");
      }
    });

    it("with bars that don't start at 0, or a bar past the axis's max", () => {
      expect(failure(histogram([[0, 1, 4]], { y: { min: 1 } }))).toBe("prose-charts: \"T\": bars start at 0, and so does its y axis.");
      expect(failure(histogram([[0, 1, 4]], { y: { max: 3 } }))).toBe("prose-charts: \"T\": its y axis stops at 3, below its tallest bar, at 4.");
    });

    it("with an x axis that leaves a bin out", () => {
      expect(failure(histogram([[0, 1, 1], [1, 2, 1]], { x: { min: 0.5 } }))).toBe("prose-charts: \"T\": its x axis has to run over every bin.");
      expect(failure(histogram([[0, 1, 1], [1, 2, 1]], { x: { max: 1.5 } }))).toBe("prose-charts: \"T\": its x axis has to run over every bin.");
    });
  });
});

/**
 * A heatmap of two rows and three columns, from 0 to 1.
 *
 * @param rest - Anything else it says, or doesn't
 * @returns The chart, as data
 */
function heatmap(rest: object = {}) {
  return { title: "T", x: { label: "x₁" }, y: { label: "x₂" }, rows: ["top", "bottom"], columns: [0, 0.5, 1], cells: [[0, 0.5, 1], [1, 0.25, 0]], ...rest };
}

describe("a heatmap", () => {
  it("shades each cell by its value, over the range its cells cover", () => {
    const figure = draw(heatmap());
    const cell = (t: string) => h("div", { className: ["chart-cell"], dataMark: "", style: `--t: ${t}` });

    expect(find(figure, "chart-cells")).toStrictEqual([h("div", { className: ["chart-cells"], style: "grid-template-columns: repeat(3, 1fr); grid-template-rows: repeat(2, 1fr)" }, ["0%", "50%", "100%", "100%", "25%", "0%"].map(cell))]);
    expect(find(figure, "chart-side")).toStrictEqual([h("div", { className: ["chart-side"], ariaHidden: "true", style: "grid-template-rows: repeat(2, minmax(0, 1fr))" }, [h("span", { style: "grid-row: 1" }, ["top"]), h("span", { style: "grid-row: 2" }, ["bottom"])])]);
    // Beside the plot in a column of their own, under the axis's name.
    expect(find(figure, "chart-box")[0]!.children!.map(child => (child.properties!.className as string[])[0])).toStrictEqual(["chart-yl", "chart-side", "chart-plot", "chart-xl"]);
    expect(find(figure, "chart-ty")).toStrictEqual([]);
    expect(words(figure, "chart-tx")).toStrictEqual([["0", "left: 16.67%"], ["0.5", "left: 50%"], ["1", "left: 83.33%"]]);
    expect(find(figure, "chart-ramp")).toStrictEqual([h("div", { className: ["chart-ramp"], ariaHidden: "true" }, [h("span", {}, ["0"]), h("span", { className: ["chart-ramp-bar"] }), h("span", {}, ["1"])])]);
    expect(figure.properties!.dataChart).toBe("{\"form\":\"heatmap\",\"xLabel\":\"x₁\",\"yLabel\":\"x₂\",\"rows\":[\"top\",\"bottom\"],\"columns\":[\"0\",\"0.5\",\"1\"],\"cells\":[[0,0.5,1],[1,0.25,0]]}");
  });

  it("shades over the range it gives", () => {
    const figure = draw(heatmap({ range: [-1, 1] }));

    expect(find(figure, "chart-cell").map(cell => cell.properties!.style)).toStrictEqual(["--t: 50%", "--t: 75%", "--t: 100%", "--t: 100%", "--t: 62.5%", "--t: 50%"]);
    expect(textContent(find(figure, "chart-ramp")[0]!)).toBe("−11");
  });

  it("lists its cells as a grid, each row named", () => {
    const head = (...cells: string[]) => h("tr", {}, cells.map(cell => h("th", {}, [cell])));

    expect(table(draw(heatmap()))).toStrictEqual(h("table", { tabIndex: 0, ariaLabel: "T" }, [
      h("thead", {}, [head("x₂ ↓ x₁ →", "0", "0.5", "1")]),
      h("tbody", {}, [named("top", "0", "0.5", "1"), named("bottom", "1", "0.25", "0")]),
    ]));
    expect(table(draw(heatmap({ x: undefined, y: undefined }))).children![0]).toStrictEqual(h("thead", {}, [head("row ↓ column →", "0", "0.5", "1")]));
  });

  it("names every other row and column past eight, starting from the first", () => {
    const names = Array.from({ length: 11 }, (_, i) => `n${i}`);
    const grid = (rows: number, columns: number) => draw({ title: "T", rows: names.slice(0, rows), columns: names.slice(0, columns), cells: names.slice(0, rows).map(() => Array.from({ length: columns }, (_, i) => i)) });
    const labels = (figure: Node, className: string) => words(figure, className).map(([label]) => label);

    // Each in its own row, the ones between left empty.
    expect(rowNames(grid(11, 9))).toStrictEqual([["n0", "grid-row: 1"], ["n2", "grid-row: 3"], ["n4", "grid-row: 5"], ["n6", "grid-row: 7"], ["n8", "grid-row: 9"], ["n10", "grid-row: 11"]]);
    expect(labels(grid(11, 9), "chart-tx")).toStrictEqual(["n0", "n2", "n4", "n6", "n8"]);
    expect(rowNames(grid(8, 8)).map(([name]) => name)).toStrictEqual(names.slice(0, 8));
    expect(labels(grid(8, 8), "chart-tx")).toStrictEqual(names.slice(0, 8));
  });

  describe("fails", () => {
    it("without one to 24 names for its rows and its columns", () => {
      const message = "prose-charts: \"T\": its rows and its columns are one to 24 names each.";

      for (const rest of [{ rows: undefined }, { rows: [] }, { columns: ["a", ""] }, { columns: Array.from({ length: 25 }, (_, i) => i) }]) {
        expect(failure(heatmap(rest))).toBe(message);
      }
    });

    it("without a number in each cell, row by row", () => {
      for (const cells of [null, [[0, 0.5, 1]], [[0, 0.5, 1], [1, 0.25]], [[0, 0.5, 1], [1, "0", 0]], [[0, 0.5, 1], 5]]) {
        expect(failure(heatmap({ cells }))).toBe("prose-charts: \"T\": its cells are a row of numbers for each of its rows, a number for each of its columns.");
      }
    });

    it("with its cells all one value and no range", () => {
      expect(failure(heatmap({ cells: [[1, 1, 1], [1, 1, 1]] }))).toBe("prose-charts: \"T\": its cells are all one value, so it needs a range to shade them over.");
      expect(find(draw(heatmap({ cells: [[1, 1, 1], [1, 1, 1]], range: [0, 1] })), "chart-cell")).toHaveLength(6);
    });

    it("with a range that isn't [min, max] around every cell", () => {
      // Left empty, as much as given wrong.
      for (const range of [null, "0-1", [0], [1, 0], [0, 0], [0, 0.9], [0.1, 1]]) {
        expect(failure(heatmap({ range }))).toBe("prose-charts: \"T\": its range is [min, max], with every cell inside it.");
      }
    });

    it("with a range, or ticks, along its rows or its columns", () => {
      expect(failure(heatmap({ x: { min: 0 } }))).toBe("prose-charts: \"T\": its x axis runs along its columns' names, so it takes only a label.");
      expect(failure(heatmap({ y: { ticks: [1] } }))).toBe("prose-charts: \"T\": its y axis runs along its rows' names, so it takes only a label.");
    });
  });
});

describe("the forms' edges", () => {
  /**
   * The words of a plot that aren't in any element of their own.
   *
   * @param figure - The chart's figure
   * @returns The plot's and the figure's own text nodes
   */
  function strays(figure: Node): Node[] {
    return [...find(figure, "chart-plot")[0]?.children ?? [], ...figure.children!].filter(child => child.type !== "element");
  }

  it("takes twelve categories, and 24 rows and columns", () => {
    const twelve = Array.from({ length: 12 }, (_, i) => `c${i}`);
    const many = Array.from({ length: 24 }, (_, i) => i);

    expect(find(draw({ title: "T", categories: twelve, series: [{ name: "s", values: twelve.map(() => 1) }] }), "chart-band")).toHaveLength(12);
    expect(find(draw({ title: "T", rows: many, columns: many, cells: many.map(() => many) }), "chart-cell")).toHaveLength(576);
  });

  it("fails a stacked area shorter than the one under it", () => {
    const a = { name: "a", kind: "area", points: [[0, 1], [5, 2], [10, 3]] };

    expect(failure(chart([a, { name: "b", kind: "area", points: [[0, 1], [5, 2]] }], { stacked: true }))).toBe("prose-charts: \"T\": stacked areas need their points at the same places across, in the same order.");
  });

  it("takes an empty bin", () => {
    expect(find(draw(histogram([[0, 1, 0], [1, 2, 3]])), "chart-bin")[0]!.properties!.style).toBe("left: 0%; width: 50%; height: 0%");
  });

  it("fails a heatmap's range that is no range, or more than one", () => {
    const message = "prose-charts: \"T\": its range is [min, max], with every cell inside it.";

    expect(failure(heatmap({ cells: [[1, 1, 1], [1, 1, 1]], range: [1, 1] }))).toBe(message);
    expect(failure(heatmap({ range: [0, 1, 5] }))).toBe(message);
    expect(failure(heatmap({ range: [0, "1"] }))).toBe(message);
  });

  it("takes an x axis that runs exactly over a histogram's bins", () => {
    expect(data(draw(histogram([[0, 1, 1], [1, 2, 1]], { x: { min: 0, max: 2 } }))).x).toStrictEqual([0, 2]);
  });

  it("places the values up the side of an axis that doesn't start at 0", () => {
    const figure = draw({ title: "T", x: { min: 0, max: 10 }, y: { min: 2, max: 6 }, series: [line("a", [[0, 3], [10, 5]])] });

    expect(words(figure, "chart-ty")).toStrictEqual([["2", "top: 100%"], ["3", "top: 75%"], ["4", "top: 50%"], ["5", "top: 25%"], ["6", "top: 0%"]]);
  });

  it("starts the side at 0 for an area among lines, and washes it as a path", () => {
    const figure = draw({ title: "T", x: { min: 0, max: 10 }, series: [{ name: "a", kind: "area", points: [[0, 4], [10, 6]] }, line("b", [[0, 5], [10, 5]])] });

    expect(data(figure).y[0]).toBe(0);
    expect(find(figure, "chart-fill")[0]!.tagName).toBe("path");
  });

  it("rounds a bar chart's axis out, and fails one whose bars are all 0", () => {
    const columns = draw(bars([{ name: "s", values: [2, 3.7] }]));
    const rows = draw(bars([{ name: "s", values: [2, 3.7] }], { horizontal: true }));

    expect(find(columns, "chart-bar").map(bar => bar.properties!.style)).toStrictEqual(["height: 50%", "height: 92.5%"]);
    expect(find(rows, "chart-bar").map(bar => bar.properties!.style)).toStrictEqual(["--w: 0.5", "--w: 0.925"]);
    expect(failure(bars([{ name: "s", values: [0, 0] }]))).toBe("prose-charts: \"T\": its bars are all 0, so its y axis needs a max to draw them against.");
    expect(failure(bars([{ name: "s", values: [0, 0] }], { horizontal: true }))).toBe("prose-charts: \"T\": its bars are all 0, so its x axis needs a max to draw them against.");
    expect(failure(histogram([[0, 1, 0]]))).toBe("prose-charts: \"T\": its bars are all 0, so its y axis needs a max to draw them against.");
    expect(find(draw(bars([{ name: "s", values: [0, 0] }], { y: { max: 1 } })), "chart-bar").map(one => one.properties!.style)).toStrictEqual(["height: 0%", "height: 0%"]);
    expect(failure(bars([{ name: "s", values: [0, 0] }], { y: { max: 0 } }))).toBe("prose-charts: \"T\": its y axis runs from 0 to 0: its min has to be below its max.");
  });

  it("draws the bars' and the bins' gridlines and baseline, and nothing stray", () => {
    const svg = (grid: string) => h("svg", { viewBox: "0 0 1000 1000", preserveAspectRatio: "none", ariaHidden: "true" }, [
      h("path", { className: ["chart-grid"], d: grid }),
      h("path", { className: ["chart-axis"], d: "M0 1000H1000" }),
    ]);
    const columns = draw(bars([{ name: "s", values: [2, 4] }]));
    const bins = draw(histogram([[0, 1, 2], [1, 2, 4]]));
    const grid = "M0 1000H1000M0 750H1000M0 500H1000M0 250H1000M0 0H1000";

    expect(find(columns, "chart-plot")[0]!.children![0]).toStrictEqual(svg(grid));
    expect(find(bins, "chart-plot")[0]!.children![0]).toStrictEqual(svg(grid));

    for (const figure of [columns, bins, draw(heatmap()), draw(bars([{ name: "s", values: [2, 4] }], { horizontal: true }))]) {
      expect(strays(figure)).toStrictEqual([]);
    }
  });

  it("names no heatmap's rows or columns in stray words where it thins them", () => {
    const names = Array.from({ length: 11 }, (_, i) => `n${i}`);

    expect(strays(draw({ title: "T", rows: names, columns: names, cells: names.map(() => names.map((_, i) => i)) }))).toStrictEqual([]);
  });

  it("trims the names of the axes along names, and names none it isn't given", () => {
    const columns = draw(bars([{ name: "s", values: [2, 4] }], { x: { label: " file " } }));
    const rows = draw(bars([{ name: "s", values: [2, 4] }], { horizontal: true, y: { label: " file " } }));
    const grid = draw(heatmap({ x: { label: " x₁ " }, y: { label: " x₂ " } }));

    expect(words(columns, "chart-xl")).toStrictEqual([["file", undefined]]);
    expect(words(rows, "chart-yl")).toStrictEqual([["file", undefined]]);
    expect([words(grid, "chart-xl"), words(grid, "chart-yl")]).toStrictEqual([[["x₁", undefined]], [["x₂", undefined]]]);
    expect(find(draw(bars([{ name: "s", values: [2, 4] }])), "chart-xl")).toStrictEqual([]);
    expect(find(draw(bars([{ name: "s", values: [2, 4] }], { horizontal: true })), "chart-yl")).toStrictEqual([]);
  });

  it("ends a histogram's axis where its bins do, wherever they start", () => {
    const figure = draw(histogram([[0.3, 1, 1], [1, 3.7, 2]]));

    expect(data(figure).x).toStrictEqual([0.3, 3.7]);
    expect(find(figure, "chart-bin").map(bin => bin.properties!.style)).toStrictEqual(["left: 0%; width: 20.59%; height: 50%", "left: 20.59%; width: 79.41%; height: 100%"]);
  });
});

describe("the forms' smaller edges", () => {
  it("takes an axis along names given with no label, as one with none", () => {
    expect(find(draw(bars([{ name: "s", values: [2, 4] }], { x: {} })), "chart-xl")).toStrictEqual([]);
    expect(find(draw(bars([{ name: "s", values: [2, 4] }], { horizontal: true, y: {} })), "chart-yl")).toStrictEqual([]);
    expect(find(draw(heatmap({ x: {}, y: {} })), "chart-xl")).toStrictEqual([]);
  });

  it("heads the table of a bar chart by its trimmed names, or by Category", () => {
    const head = (figure: Node) => table(figure).children![0]!.children![0]!.children!.map(textContent);

    expect(head(draw(bars([{ name: "s", values: [2, 4] }], { x: { label: " file " } })))).toStrictEqual(["file", "Value"]);
    expect(head(draw(bars([{ name: "s", values: [2, 4] }], { horizontal: true })))).toStrictEqual(["Category", "Value"]);
    expect(head(draw(bars([{ name: "s", values: [2, 4] }], { horizontal: true, y: { label: " file " } })))).toStrictEqual(["file", "Value"]);
  });

  it("keys the bars across in the legend as bars", () => {
    expect(find(draw(bars([{ name: "s", values: [2, 4] }, { name: "t", values: [1, 1] }], { horizontal: true })), "chart-key").map(key => key.properties!.dataKind)).toStrictEqual(["bars", "bars"]);
  });

  it("rounds a histogram's side out to clean steps", () => {
    const figure = draw(histogram([[0, 1, 3], [1, 2, 9]]));

    expect(find(figure, "chart-bin").map(bin => bin.properties!.style)).toStrictEqual(["left: 0%; width: 50%; height: 30%", "left: 50%; width: 50%; height: 90%"]);
  });

  it("names a heatmap's columns as ticks", () => {
    expect(find(draw(heatmap()), "chart-tx")[0]).toStrictEqual(tx("16.67%", "0"));
  });
});
