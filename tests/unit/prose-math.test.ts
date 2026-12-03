import { describe, expect, it } from "vitest";

import proseMath from "~/lib/prose-math";



type Node = { type: string; value?: string; tagName?: string; properties?: Record<string, unknown>; children?: Node[] };
type Plugin = { name: string; element: { filter: string[]; visit: (node: Node, ctx: { textContent: (node: Node) => string }) => unknown } };
type Options = { hastPlugins: unknown[]; features?: Record<string, unknown> };

/**
 * Runs the integration's setup on a stand-in for Astro's config.
 *
 * @param processor - The Markdown processor the config names
 * @returns What the setup was given, as it left it
 */
function setUp(processor: unknown): { markdown: { processor: unknown } } {
  const config = { markdown: { processor } };
  const hook = proseMath().hooks["astro:config:setup"] as unknown as (options: { config: unknown }) => void;

  hook({ config });

  return config;
}

/**
 * The plugin the integration adds to Sätteri.
 *
 * @returns The plugin
 */
function plugin(): Plugin {
  const options: Options = { hastPlugins: [], features: {} };

  setUp({ name: "satteri", options });

  return options.hastPlugins[0] as Plugin;
}

/**
 * A node's text, as Sätteri's context reads it.
 *
 * @param node - The node
 * @returns Its text
 */
function textContent(node: Node): string {
  return node.type === "text" ? node.value ?? "" : (node.children ?? []).map(textContent).join("");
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

    setUp({ name: "satteri", options });

    expect(options.features).toStrictEqual({ gfm: true, math: { singleDollarTextMath: false } });
    expect(options.hastPlugins).toHaveLength(2);
    expect(options.hastPlugins[0]).toBe("before");
    expect((options.hastPlugins[1] as Plugin).name).toBe("math");
    expect((options.hastPlugins[1] as Plugin).element.filter).toStrictEqual(["pre", "code"]);
  });

  it("turns math on when Sätteri has no features yet", () => {
    const options: Options = { hastPlugins: [] };

    setUp({ name: "satteri", options });

    expect(options.features).toStrictEqual({ math: { singleDollarTextMath: false } });
  });

  it("fails when Markdown is no longer Sätteri's", () => {
    const message = "prose-math: Markdown is no longer rendered by Sätteri; port the plugin.";

    expect(() => setUp({ name: "remark", options: { hastPlugins: [] } })).toThrow(new Error(message));
    expect(() => setUp(undefined)).toThrow(new Error(message));
  });
});

describe("the math plugin", () => {
  it("renders a formula inside a line as MathML, without KaTeX's span or namespace", () => {
    expect(visit(code(["language-math", "math-inline"], "x_1"))).toStrictEqual({
      type: "raw",
      value: "<math><semantics><mrow><msub><mi>x</mi><mn>1</mn></msub></mrow><annotation encoding=\"application/x-tex\">x_1</annotation></semantics></math>",
    });
  });

  it("reads a formula's whole text, however it is split", () => {
    expect(visit(code("math-inline", "a", "+", "b"))).toStrictEqual({
      type: "raw",
      value: "<math><semantics><mrow><mi>a</mi><mo>+</mo><mi>b</mi></mrow><annotation encoding=\"application/x-tex\">a+b</annotation></semantics></math>",
    });
  });

  it("renders a formula set apart as display math, in a box of its own", () => {
    expect(visit(pre({ type: "text", value: "\n" }, code(["language-math", "math-display"], String.raw`\frac{1}{2}`)))).toStrictEqual({
      type: "raw",
      value: "<div class=\"math-block\"><math display=\"block\"><semantics><mrow><mfrac><mn>1</mn><mn>2</mn></mfrac></mrow><annotation encoding=\"application/x-tex\">\\frac{1}{2}</annotation></semantics></math></div>",
    });
  });

  it("renders only the formula a <pre> holds", () => {
    expect(visit(pre(code(["language-ts"], "a"), code(["math-display"], "x")))).toStrictEqual({
      type: "raw",
      value: "<div class=\"math-block\"><math display=\"block\"><semantics><mrow><mi>x</mi></mrow><annotation encoding=\"application/x-tex\">x</annotation></semantics></math></div>",
    });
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
    expect(() => visit(code(["math-inline"], String.raw`\frac{`))).toThrow(new Error(String.raw`prose-math: KaTeX parse error: Unexpected end of input in a macro argument, expected '}' at end of input: \frac{${"\n"}  in: \frac{`));
    expect(() => visit(pre(code(["math-display"], String.raw`\nope`)))).toThrow(new Error(String.raw`prose-math: KaTeX parse error: Undefined control sequence: \nope at position 1: \̲n̲o̲p̲e̲${"\n"}  in: \nope`));
  });
});
