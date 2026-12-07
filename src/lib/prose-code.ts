import type { AstroIntegration } from "astro";

import type { Element, Node } from "./satteri";

import langkama from "./langkama.tmLanguage.json";
import pawn from "./pawn.tmLanguage.json";
import { h, satteri } from "./satteri";



/*
 * A post's code blocks, as Astro colors them: each in a box of its own, with the name of
 * its language in a tag on its corner, in a bar that stays in sight while the block
 * scrolls by. A script makes the tag the button that copies the code, beside one for
 * the blocks' options (scripts/code.ts). A Shiki transformer, so it runs where the code
 * is colored; it joins Astro's Markdown config through an integration, whose
 * fingerprint has Astro render the posts again when this file or a grammar changes.
 *
 * Two languages have grammars of their own, which Shiki lacks: Pawn, the one the Pawn
 * extension for VS Code uses (pawn.tmLanguage.json, third-party-licenses.txt), and
 * LangKama, the group's slang as a language, from its lexer (langkama.tmLanguage.json).
 *
 * A post can mark parts of its code in a color its text names ("the orange parts"):
 * such a part sits between ⟦orange⟧ and ⟦/orange⟧ in the block. The marks come out of
 * the code, and the part is highlighted in that color, over the code's own colors, a
 * line at a time and from its first character to its last (global.css).
 */

/** The names the tags show, by the language a block is fenced as, where it isn't just the language capitalized. */
const NAMES: Record<string, string> = {
  cpp: "C++",
  css: "CSS",
  html: "HTML",
  js: "JavaScript",
  json: "JSON",
  langkama: "LangKama",
  plaintext: "Text",
  ts: "TypeScript",
};

/**
 * The name a code block's tag shows for its language.
 *
 * @param lang - The language the block is fenced as
 * @returns Its name, or the language itself, capitalized
 */
export function languageName(lang: string): string {
  return NAMES[lang] ?? lang.charAt(0).toUpperCase() + lang.slice(1);
}

/** The colors a part can be marked in, each given in global.css ([data-mark], --mark). */
const COLORS = ["orange", "green", "seagreen", "blue"];

/** A part of a block marked in a color: where it starts and ends in the code, without the marks. */
type Mark = { start: number; end: number; color: string };

/**
 * A marked part, split into its lines, each from its first character to its last.
 *
 * @param code - The code
 * @param start - Where the part starts
 * @param end - Where it ends
 * @param color - Its color
 * @returns Its lines' parts, leaving out any line it only has blanks of
 */
function lines(code: string, start: number, end: number, color: string): Mark[] {
  const parts: Mark[] = [];
  let from = start;

  while (from < end) {
    const lineEnd = code.indexOf("\n", from);
    const to = lineEnd === -1 || lineEnd > end ? end : lineEnd;
    const text = code.slice(from, to);
    const lead = text.length - text.trimStart().length;
    const trail = text.length - text.trimEnd().length;

    if (text.trim()) {
      parts.push({ start: from + lead, end: to - trail, color });
    }

    from = to + 1;
  }

  return parts;
}

/**
 * Takes the marks out of a block's code.
 *
 * @param code - The code, with its marks
 * @returns The code without them, and its marked parts, each a line at most, from its first character to its last
 * @throws {Error} Where a mark is closed that isn't open, or left open
 */
export function readMarks(code: string): { code: string; marks: Mark[] } {
  const open: { color: string; start: number }[] = [];
  const marks: Mark[] = [];
  let plain = "";
  let last = 0;

  for (const match of code.matchAll(/⟦(\/?)([a-z]+)⟧/g)) {
    const [whole, closing, color] = match as unknown as [string, string, string];

    if (!COLORS.includes(color)) {
      throw new Error(`prose-code: ⟦${color}⟧ has no color in global.css (--mark), which has ${COLORS.join(", ")}.`);
    }

    plain += code.slice(last, match.index);
    last = match.index! + whole.length;

    if (!closing) {
      open.push({ color, start: plain.length });
      continue;
    }

    const mark = open.pop();

    if (mark?.color !== color) {
      throw new Error(`prose-code: ⟦/${color}⟧ closes ${mark ? `⟦${mark.color}⟧` : "nothing"}.`);
    }

    // A part marked inside another keeps its own color where the two mark the same characters.
    marks.push(...lines(plain, mark.start, plain.length, color).filter(part => !marks.some(inner => inner.start === part.start && inner.end === part.end)));
  }

  if (open.length) {
    throw new Error(`prose-code: ⟦${open.at(-1)!.color}⟧ is never closed.`);
  }

  plain += code.slice(last);

  return { code: plain, marks };
}

type Root = { type: "root"; children: Node[] };
/** What Shiki colors a block with, as the transformer reads it. */
export type Options = { lang: string; decorations?: unknown[] };

/** The transformer, with the language Shiki colors the block as. */
export const transformer = {
  name: "prose-code",
  // Its marks out of the code, and in their place, the parts they mark, highlighted.
  preprocess(code: string, options: Options): string {
    const { code: plain, marks } = readMarks(code);

    if (marks.length) {
      options.decorations = [
        ...(options.decorations ?? []),
        // Each in a span of its own, even across a whole line, which line numbers widen.
        ...marks.map(({ start, end, color }) => ({ start, end, alwaysWrap: true, properties: { dataMark: color } })),
      ];
    }

    return plain;
  },
  // Code that wraps never scrolls, so a block is no stop for the Tab key; where the
  // blocks' options unwrap it, scripts/code.ts makes it one.
  pre(node: Element): void {
    delete node.properties.tabindex;
  },
  root(this: { options: Options }, root: Root): void {
    const pre = root.children.find((node): node is Element => node.type === "element" && (node as Element).tagName === "pre");

    if (pre) {
      // How many digits its last line's number has, for the numbers' column (global.css).
      const code = pre.children.find((node): node is Element => node.type === "element");
      const count = code?.children.filter(node => node.type === "element").length ?? 0;

      root.children = [h("div", { className: ["code"], style: `--digits: ${String(Math.max(count, 1)).length}` }, [h("div", { className: ["code-bar"] }, [h("span", { className: ["code-lang"] }, [languageName(this.options.lang)])]), pre])];
    }
  },
};

/**
 * Adds Pawn's and LangKama's grammars, and the transformer, to Astro's Shiki config.
 *
 * @param markdown - Astro's Markdown config
 */
function configure(markdown: Record<string, unknown>): void {
  const shiki = (markdown.shikiConfig ?? {}) as { langs?: unknown[]; transformers?: unknown[] };

  markdown.shikiConfig = {
    ...shiki,
    langs: [...(shiki.langs ?? []), { ...pawn, name: "pawn" }, langkama],
    transformers: [...(shiki.transformers ?? []), transformer],
  };
}

/**
 * The integration that colors Pawn and LangKama, and boxes, tags and marks a post's code blocks.
 *
 * @returns The integration
 */
export default function proseCode(): AstroIntegration {
  return satteri("prose-code", {
    plugins: [],
    files: ["src/lib/prose-code.ts", "src/lib/pawn.tmLanguage.json", "src/lib/langkama.tmLanguage.json", "src/lib/satteri.ts"],
    configure,
  });
}
