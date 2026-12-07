import type { Options } from "~/lib/prose-code";
import type { Element, Node } from "~/lib/satteri";

import { describe, expect, it } from "vitest";

import proseCode, { languageName, readMarks, transformer } from "~/lib/prose-code";
import { h } from "~/lib/satteri";

import { printsFiles, setUp } from "../satteri";



/**
 * What the transformer makes of Shiki's tree for a block, in a language.
 *
 * @param children - The tree's nodes
 * @param lang - The language the block is fenced as
 * @returns The tree's nodes after it
 */
function root(children: Node[], lang = "pawn"): Node[] {
  const tree = { type: "root" as const, children };

  transformer.root.call({ options: { lang } }, tree);

  return tree.children;
}

describe("a code block's language", () => {
  it("is named as people write it", () => {
    expect(["pawn", "langkama", "cpp", "js", "ts", "text", "plaintext"].map(languageName)).toEqual(["Pawn", "LangKama", "C++", "JavaScript", "TypeScript", "Text", "Text"]);
  });

  it("is capitalized where it has no name of its own", () => {
    expect(languageName("rust")).toBe("Rust");
  });
});

describe("a code block", () => {
  it("is boxed with a tag that names its language", () => {
    const pre = h("pre", { className: ["astro-code"] }, ["new x;"]);

    expect(root([pre], "cpp")).toEqual([h("div", { className: ["code"], style: "--digits: 1" }, [h("div", { className: ["code-bar"] }, [h("span", { className: ["code-lang"] }, ["C++"])]), pre])]);
  });

  it("knows how many digits its last line's number has", () => {
    const lines = Array.from({ length: 12 }, () => h("span", { className: ["line"] }));
    const [box] = root([h("pre", {}, [h("code", {}, lines)])]) as Element[];

    expect(box!.properties.style).toBe("--digits: 2");
  });

  it("is left as it is when Shiki's tree holds no <pre>", () => {
    const text: Node = { type: "text", value: "x" };

    expect(root([text])).toEqual([text]);
  });

  it("is no stop for the Tab key", () => {
    const pre: Element = h("pre", { tabindex: "0", className: ["astro-code"] });

    transformer.pre(pre);

    expect(pre.properties).toEqual({ className: ["astro-code"] });
  });
});

describe("a post's marked code", () => {
  it("comes out of its marks, its parts kept a line at a time, from their first character to their last", () => {
    const { code, marks } = readMarks("a\n⟦orange⟧  if(x)\n  {\n\n  }  ⟦/orange⟧\nb");

    expect(code).toBe("a\n  if(x)\n  {\n\n  }  \nb");
    expect(marks.map(({ start, end, color }) => [code.slice(start, end), color])).toEqual([["if(x)", "orange"], ["{", "orange"], ["}", "orange"]]);
  });

  it("keeps a part marked inside another in its own color", () => {
    const { code, marks } = readMarks("⟦orange⟧x(⟦green⟧\"y\"⟦/green⟧);\n  ⟦blue⟧z = 1;⟦/blue⟧⟦/orange⟧");

    expect(marks.map(({ start, end, color }) => [code.slice(start, end), color])).toEqual([["\"y\"", "green"], ["z = 1;", "blue"], ["x(\"y\");", "orange"]]);
  });

  it("is left as it is where nothing is marked", () => {
    expect(readMarks("new x;")).toEqual({ code: "new x;", marks: [] });
  });

  it("can't close a mark that isn't open, or another than the last opened, or leave one open", () => {
    expect(() => readMarks("x⟦/orange⟧")).toThrow("⟦/orange⟧ closes nothing");
    expect(() => readMarks("⟦green⟧x⟦/orange⟧")).toThrow("⟦/orange⟧ closes ⟦green⟧");
    expect(() => readMarks("⟦orange⟧x")).toThrow("⟦orange⟧ is never closed");
  });

  it("can only be in a color the stylesheet has", () => {
    expect(() => readMarks("⟦red⟧x⟦/red⟧")).toThrow("⟦red⟧ has no color in global.css");
  });

  it("is highlighted where Shiki colors it", () => {
    const options: Options = { lang: "pawn", decorations: [{ start: 0, end: 1 }] };

    expect(transformer.preprocess("⟦orange⟧x⟦/orange⟧;", options)).toBe("x;");
    expect(options.decorations).toEqual([{ start: 0, end: 1 }, { start: 0, end: 1, alwaysWrap: true, properties: { dataMark: "orange" } }]);
  });

  it("leaves Shiki's decorations alone where nothing is marked", () => {
    const options: Options = { lang: "pawn" };

    expect(transformer.preprocess("x;", options)).toBe("x;");
    expect(options.decorations).toBeUndefined();
  });

  it("adds to decorations Shiki has none of yet", () => {
    const options: Options = { lang: "pawn" };

    transformer.preprocess("⟦blue⟧x⟦/blue⟧", options);

    expect(options.decorations).toEqual([{ start: 0, end: 1, alwaysWrap: true, properties: { dataMark: "blue" } }]);
  });
});

describe("the integration", () => {
  it("adds Pawn's grammar and the transformer after any Astro already has", () => {
    const other = { name: "other" };
    const { markdown } = setUp(proseCode(), { name: "satteri", options: { hastPlugins: [] } }, { shikiConfig: { wrap: true, langs: ["c"], transformers: [other] } });
    const shiki = markdown.shikiConfig as { wrap: boolean; langs: unknown[]; transformers: unknown[] };

    expect(shiki.wrap).toBe(true);
    expect(shiki.langs).toEqual(["c", expect.objectContaining({ name: "pawn", scopeName: "source.pawn" }), expect.objectContaining({ name: "langkama", scopeName: "source.langkama" })]);
    expect(shiki.transformers).toEqual([other, transformer]);
  });

  it("adds them where Astro has no Shiki config yet", () => {
    const { markdown } = setUp(proseCode(), { name: "satteri", options: { hastPlugins: [] } });
    const shiki = markdown.shikiConfig as { langs: unknown[]; transformers: unknown[] };

    expect(shiki.langs).toEqual([expect.objectContaining({ name: "pawn" }), expect.objectContaining({ name: "langkama" })]);
    expect(shiki.transformers).toEqual([transformer]);
  });

  it("has the posts drawn again when its file changes", () => {
    expect(printsFiles(proseCode())).toBe(true);
  });
});
