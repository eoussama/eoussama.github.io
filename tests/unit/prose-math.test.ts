import type { Node, Options, Plugin } from "../satteri";

import { describe, expect, it } from "vitest";

import proseMath from "~/lib/prose-math";

import { printsFiles, setUp, textContent } from "../satteri";



/**
 * The plugin the integration adds to Sätteri.
 *
 * @returns The plugin
 */
function plugin(): Plugin {
  const options: Options = { hastPlugins: [], features: {} };

  setUp(proseMath(), { name: "satteri", options });

  return options.hastPlugins[0] as Plugin;
}


/**
 * Hands a node to the plugin.
 *
 * @param node - The node
 * @returns What the plugin makes of it
 */
function visit(node: Node): unknown {
  return plugin().element.visit(node, { textContent });
}

/**
 * The HTML a formula became, which the page holds as it is.
 *
 * @param result - What the plugin made of the formula
 * @returns The HTML
 */
function mathml(result: unknown): string {
  expect(result).toMatchObject({ type: "raw", value: expect.any(String) });

  return (result as { value: string }).value;
}

/**
 * The note MathML keeps of the TeX it was written in, which KaTeX adds.
 *
 * @param tex - The formula
 * @returns The note
 */
function TEX(tex: string): string {
  return `<annotation encoding="application/x-tex">${tex}</annotation>`;
}

/**
 * Sätteri's <code> around a formula.
 *
 * @param className - Its classes
 * @param tex - The formula, split into the text nodes it is held in
 * @returns The element
 */
function code(className: unknown, ...tex: string[]): Node {
  return { type: "element", tagName: "code", properties: { className }, children: tex.map(value => ({ type: "text", value })) };
}

/**
 * A <pre> around what it holds.
 *
 * @param children - What it holds
 * @returns The element
 */
function pre(...children: Node[]): Node {
  return { type: "element", tagName: "pre", properties: {}, children };
}

describe("proseMath", () => {
  it("names itself", () => {
    expect(proseMath().name).toBe("prose-math");
  });

  it("turns math on in Sätteri, keeping its other features, and adds its plugin", () => {
    const options: Options = { hastPlugins: ["before"], features: { gfm: true, math: "old" } };

    setUp(proseMath(), { name: "satteri", options });

    expect(options.features).toStrictEqual({ gfm: true, math: { singleDollarTextMath: false } });
    expect(options.hastPlugins).toHaveLength(2);
    expect(options.hastPlugins[0]).toBe("before");
    expect((options.hastPlugins[1] as Plugin).name).toBe("math");
    expect((options.hastPlugins[1] as Plugin).element.filter).toStrictEqual(["pre", "code"]);
  });

  it("turns math on when Sätteri has no features yet", () => {
    const options: Options = { hastPlugins: [] };

    setUp(proseMath(), { name: "satteri", options });

    expect(options.features).toStrictEqual({ math: { singleDollarTextMath: false } });
  });

  it("fingerprints its files, so the posts are drawn anew when one changes", () => {
    expect(printsFiles(proseMath())).toBe(true);
  });

  it("fails when Markdown is no longer Sätteri's", () => {
    const message = "prose-math: Markdown is no longer rendered by Sätteri; port the plugin.";

    expect(() => setUp(proseMath(), { name: "remark", options: { hastPlugins: [] } })).toThrow(new Error(message));
    expect(() => setUp(proseMath(), undefined)).toThrow(new Error(message));
  });
});

describe("the math plugin", () => {
  it("renders a formula inside a line as MathML, without KaTeX's span or namespace", () => {
    const value = mathml(visit(code(["language-math", "math-inline"], "x_1")));

    expect(value.startsWith("<math><semantics>")).toBe(true);
    expect(value.endsWith("</semantics></math>")).toBe(true);
    expect(value).toContain("<msub><mi>x</mi><mn>1</mn></msub>");
    expect(value).toContain(TEX("x_1"));
    expect(value).not.toMatch(/xmlns|katex|display=/);
  });

  it("reads a formula's whole text, however it is split", () => {
    expect(mathml(visit(code("math-inline", "a", "+", "b")))).toContain(TEX("a+b"));
  });

  it("renders a formula set apart as display math, in a box of its own", () => {
    const value = mathml(visit(pre({ type: "text", value: "\n" }, code(["language-math", "math-display"], String.raw`\frac{1}{2}`))));

    expect(value.startsWith("<div class=\"math-block\"><math display=\"block\"><semantics>")).toBe(true);
    expect(value.endsWith("</semantics></math></div>")).toBe(true);
    expect(value).toContain(TEX(String.raw`\frac{1}{2}`));
    expect(value).not.toMatch(/xmlns|katex/);
  });

  it("renders only the formula a <pre> holds", () => {
    const value = mathml(visit(pre(code(["language-ts"], "a"), code(["math-display"], "x"))));

    expect(value.startsWith("<div class=\"math-block\">")).toBe(true);
    expect(value).toContain(TEX("x"));
    expect(value).not.toContain(">a<");
  });

  it("leaves a code block that holds no formula alone", () => {
    expect(visit(pre(code(["language-ts"], "x")))).toBeUndefined();
    expect(visit(pre(code(["math-inline"], "x")))).toBeUndefined();
    expect(visit(pre({ type: "text", value: "x" }))).toBeUndefined();
    expect(visit(pre({ type: "raw", properties: { className: ["math-display"] }, children: [{ type: "text", value: "x" }] }))).toBeUndefined();
    expect(visit(pre({ type: "element", tagName: "code", children: [{ type: "text", value: "x" }] }))).toBeUndefined();
  });

  it("leaves code inside a line that is not a formula alone", () => {
    expect(visit(code(["language-ts"], "x"))).toBeUndefined();
    expect(visit(code(["math-display"], "x"))).toBeUndefined();
    expect(visit(code(undefined, "x"))).toBeUndefined();
    expect(visit({ type: "element", tagName: "code", children: [{ type: "text", value: "x" }] })).toBeUndefined();
  });

  it("fails on a formula KaTeX can't read, naming it", () => {
    expect(() => visit(code(["math-inline"], String.raw`\frac{`))).toThrow(/^prose-math: KaTeX parse error: .+\n {2}in: \\frac\{$/);
    expect(() => visit(pre(code(["math-display"], String.raw`\nope`)))).toThrow(/^prose-math: KaTeX parse error: .+\n {2}in: \\nope$/);
  });
});
