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
 * The table of a chart's numbers.
 *
 * @param figure - The chart's figure
 * @returns The table
 */
function table(figure: Node): Node {
  return find(figure, "chart-data")[0]!.children![1]!;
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
      dataChart: "{\"x\":[-6,6],\"y\":[0,1],\"xLabel\":\"z\",\"yLabel\":\"output\",\"series\":[{\"name\":\"sigmoid\",\"kind\":\"line\",\"points\":[[-6,0],[0,0.5],[6,1]]}]}",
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
        h("table", { tabIndex: 0, ariaLabel: "Sigmoid" }, [
          h("thead", {}, [h("tr", {}, [h("th", {}, ["z"]), h("th", {}, ["output"])])]),
          h("tbody", {}, [tr("−6", "0"), tr("0", "0.5"), tr("6", "1")]),
        ]),
      ]),
    ]));
  });

  it("draws a line and points from their data, with a legend, the line's name at its end, and a table by series", () => {
    expect(draw({ title: "Mixed", series: [line("fit", [[0, 1], [10, 9]]), dots("data", [[2, 3], [8, 7]])] })).toStrictEqual(h("figure", {
      className: ["chart"],
      dir: "ltr",
      dataChart: "{\"x\":[0,10],\"y\":[0,10],\"xLabel\":\"\",\"yLabel\":\"\",\"series\":[{\"name\":\"fit\",\"kind\":\"line\",\"points\":[[0,1],[10,9]]},{\"name\":\"data\",\"kind\":\"points\",\"points\":[[2,3],[8,7]]}]}",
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
        h("table", { tabIndex: 0, ariaLabel: "Mixed" }, [
          h("thead", {}, [h("tr", {}, [h("th", {}, ["Series"]), h("th", {}, ["x"]), h("th", {}, ["y"])])]),
          h("tbody", {}, [tr("fit", "0", "1"), tr("fit", "10", "9"), tr("data", "2", "3"), tr("data", "8", "7")]),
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
      expect(failure({ title: "T", series: [{ name: 5, points: [[0, 0], [1, 1]] }] })).toBe("prose-charts: \"T\": series 1 needs a name.");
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

    it("that says what a chart doesn't take", () => {
      expect(failure(chart([line("a", [[0, 0], [1, 1]])], { horizontal: true }))).toBe("prose-charts: \"T\": a chart takes no \"horizontal\", only title, x, y, aspect, series and stacked.");
    });

    it("with a stack that isn't true or false", () => {
      expect(failure(chart([{ name: "a", kind: "area", points: [[0, 0], [1, 1]] }], { stacked: "yes" }))).toBe("prose-charts: \"T\": its stacked is true or false.");
    });

    it("with an aspect that isn't a number above 0", () => {
      for (const aspect of [0, -1, "wide"]) {
        expect(failure({ title: "T", series, aspect })).toBe("prose-charts: \"T\": its aspect is its width over its height, a number above 0.");
      }

      expect(failure("title: T\naspect: .inf\nseries: [{ name: a, points: [[0, 0], [1, 1]] }]")).toBe("prose-charts: \"T\": its aspect is its width over its height, a number above 0.");
    });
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

describe("the edges", () => {
  it("fails a stacked area shorter than the one under it", () => {
    const a = { name: "a", kind: "area", points: [[0, 1], [5, 2], [10, 3]] };

    expect(failure(chart([a, { name: "b", kind: "area", points: [[0, 1], [5, 2]] }], { stacked: true }))).toBe("prose-charts: \"T\": stacked areas need their points at the same places across, in the same order.");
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
});
