import type { AstroIntegration } from "astro";

import katex from "katex";



/*
 * Math in posts, written in TeX between double dollars: `$$w_1 x_1$$` inside a line,
 * or a block of its own between two `$$` lines for an equation set apart. A single
 * dollar stays a dollar, so a price ($0.04) never turns into math.
 *
 * It is turned into MathML as the site is built, by KaTeX: the browser lays it out
 * itself, in the page's own colors (global.css), with no script, stylesheet or font
 * to load, and nothing for the site's security policy to allow. A formula KaTeX can't
 * read fails the build, with the formula in the message, rather than reach a page.
 */

type Element = { type: "element"; tagName: string; properties: Record<string, unknown>; children: Node[] };
type Node = Element | { type: string };
type Context = { textContent: (node: Node) => string };

/**
 * An element's classes.
 *
 * @param node - The element
 * @returns Its class names
 */
function classes(node: Node): string[] {
  return node.type === "element" ? [(node as Element).properties?.className ?? []].flat() as string[] : [];
}

/**
 * A formula, as MathML for the page to hold as it is.
 *
 * @param tex - The formula, in TeX
 * @param display - Whether it stands on its own, rather than inside a line
 * @returns The node that holds it
 */
function mathml(tex: string, display: boolean): { type: "raw"; value: string } {
  let html: string;

  try {
    html = katex.renderToString(tex, { output: "mathml", displayMode: display, throwOnError: true });
  }
  catch (error) {
    throw new Error(`prose-math: ${(error as Error).message}\n  in: ${tex}`);
  }

  // KaTeX wraps the <math> in a span of its own, and names MathML's namespace, which
  // HTML gives it anyway. A formula set apart sits in a box of its own, which scrolls
  // sideways on a narrow screen rather than run off it.
  const own = html.replace(/^<span class="katex">|<\/span>$/g, "").replace(" xmlns=\"http://www.w3.org/1998/Math/MathML\"", "");

  return { type: "raw", value: display ? `<div class="math-block">${own}</div>` : own };
}

/** Sätteri's math: a <code> inside a line, or a <pre> around one for a formula set apart. */
const math = {
  name: "math",
  element: {
    filter: ["pre", "code"],
    visit(node: Readonly<Element>, ctx: Context): { type: "raw"; value: string } | void {
      if (node.tagName === "pre") {
        const code = node.children.find(child => classes(child).includes("math-display"));

        return code ? mathml(ctx.textContent(code), true) : undefined;
      }

      return classes(node).includes("math-inline") ? mathml(ctx.textContent(node), false) : undefined;
    },
  },
};

/**
 * The integration that has Astro's Markdown processor read math, and render it.
 *
 * @returns The integration
 */
export default function proseMath(): AstroIntegration {
  return {
    name: "prose-math",
    hooks: {
      "astro:config:setup": ({ config }) => {
        const processor = config.markdown.processor as { name: string; options: { hastPlugins: unknown[]; features?: Record<string, unknown> } } | undefined;

        if (processor?.name !== "satteri") {
          throw new Error("prose-math: Markdown is no longer rendered by Sätteri; port the plugin.");
        }

        processor.options.features = { ...processor.options.features, math: { singleDollarTextMath: false } };
        processor.options.hastPlugins.push(math);
      },
    },
  };
}
