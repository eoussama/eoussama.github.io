import type { LucideIconData } from "@lucide/icons";
import type { AstroIntegration } from "astro";

import type { IconOptions } from "./icons";
import type { Element, Node, Text } from "./satteri";

import ArrowUpRight from "@lucide/icons/icons/arrow-up-right";
import AtSign from "@lucide/icons/icons/at-sign";
import ChevronRight from "@lucide/icons/icons/chevron-right";

import { short } from "./glue";
import { parts, svgAttributes } from "./icons";
import { classes, h, satteri } from "./satteri";
import { keepFrom } from "./tail";



/**
 * Links in posts, made to read as the site's own:
 *
 * - A link that leaves the site does what Ext.astro's do: it opens in a new tab, ends
 *   in the arrow that nudges out on hover, keeps its last word on one line with it,
 *   and tells screen readers it opens a new tab.
 * - A link to another page of the site ends in the chevron the site's own links have,
 *   and an email address in an at sign, both shown on hover.
 * - A heading is a link to itself, as the margin headings are, showing a "#" on hover.
 *
 * Posts are written in English, so the words for screen readers are too.
 *
 * Astro renders Markdown with Sätteri, whose plugins visit the tree's elements by tag;
 * these are added to it as an integration (satteri.ts), so they need no package of
 * their own.
 */

const HINT = " (opens in a new tab)";
/** A web address, its scheme in any case. */
const WEB = /^https?:\/\//i;
const ANCHOR = ", link to this section";

/**
 * Attributes as the tree names them: "stroke-width" as strokeWidth.
 *
 * @param attrs - The attributes
 * @returns Them, renamed
 */
function camel(attrs: Record<string, string | number>): Record<string, string | number> {
  return Object.fromEntries(Object.entries(attrs).map(([name, value]) => [name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase()), value]));
}

/**
 * An icon, set as Icon.astro sets it (icons.ts), as an element of the tree.
 *
 * @param icon - The icon
 * @param options - Its box, line and classes
 * @returns The icon's svg
 */
export function iconElement(icon: LucideIconData, options: IconOptions): Element {
  const { class: names, ...attrs } = svgAttributes(icon, options);

  return h("svg", { className: String(names).split(" "), ...camel(attrs) }, parts(icon).map(([tag, part]) => h(tag, camel(part))));
}

/**
 * The arrow, set as Ext.astro sets it.
 *
 * @returns The arrow's svg
 */
function arrow(): Element {
  return iconElement(ArrowUpRight, { class: "arrow", size: 11, stroke: 1.5 });
}

/**
 * The icon that ends a link within the site, as LinkIcon.astro sets it: a chevron for
 * a page, an at sign for an email. It shows on hover, and always on a touch screen.
 *
 * @param kind - What the link opens
 * @returns The icon's svg
 */
function linkIcon(kind: "page" | "mail"): Element {
  return kind === "mail"
    ? iconElement(AtSign, { class: "lk-ic lk-mail", size: 11, stroke: 1.25 })
    : iconElement(ChevronRight, { class: "lk-ic lk-page", size: 11, stroke: 1.5 });
}

/**
 * Whether an address leaves the site.
 *
 * @param href - The address
 * @param site - The site's own address
 * @returns True for an http(s) address on another host
 */
function leaves(href: unknown, site: string): boolean {
  if (typeof href !== "string" || !WEB.test(href)) {
    return false;
  }

  if (!URL.canParse(href)) {
    throw new Error(`prose-links: "${href}" is not an address a link can go to.`);
  }

  return new URL(href).origin !== new URL(site).origin;
}

/**
 * A link's children with the arrow added, the last word of the text kept beside it,
 * and the hint for screen readers.
 *
 * @param children - The link's children
 * @returns The new children
 */
function decorated(children: readonly Node[]): Node[] {
  const out = [...children];
  const last = out.at(-1);
  let end: Node = arrow();

  if (last?.type === "text") {
    const { value } = last as Text;
    const word = Math.max(value.search(/\S+\s*$/), 0);
    const cut = word + keepFrom(value.slice(word).trimEnd());

    out.pop();

    if (cut > 0) {
      out.push({ type: "text", value: value.slice(0, cut) });
    }

    end = h("span", { className: ["ext-tail"] }, [{ type: "text", value: value.slice(cut).trimEnd() }, arrow()]);
  }

  return [...out, end, h("span", { className: ["sr"] }, [{ type: "text", value: HINT }])];
}

/**
 * A node's text, as a reader sees it.
 *
 * @param node - The node
 * @returns Its text
 */
function text(node: Node): string {
  if (node.type === "text") {
    return (node as Text).value;
  }

  return "children" in node ? (node as Element).children.map(text).join("") : "";
}

/**
 * Whether a node holds a link, which a heading's own link cannot wrap.
 *
 * @param node - The node
 * @returns True when a link is inside
 */
function hasLink(node: Node): boolean {
  return node.type === "element" && ((node as Element).tagName === "a" || (node as Element).children.some(hasLink));
}

/**
 * Turns a heading's words into its address, as GitHub does and as Astro would have:
 * lowercased, punctuation dropped, spaces turned to hyphens, and a number added when
 * the same words came before.
 *
 * @param words - The heading's text
 * @param taken - The addresses already given in this document
 * @returns The address
 */
function slug(words: string, taken: Map<string, number>): string {
  const base = words.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, "").replace(/ /g, "-");
  let id = base;
  let n = taken.get(base) ?? 0;

  while (taken.has(id)) {
    n += 1;
    id = `${base}-${n}`;
  }

  taken.set(base, n);
  taken.set(id, 0);

  return id;
}

/**
 * Makes each heading a link to itself. The addresses are given here, before Astro's
 * own step would give them, so the link and the heading agree; Astro keeps an address
 * that is already there.
 *
 * @returns A fresh plugin for one document
 */
function headingLinks() {
  const taken = new Map<string, number>();

  return {
    name: "heading-links",
    element: {
      filter: ["h2", "h3", "h4", "h5", "h6"],
      visit(node: Readonly<Element>): Element | void {
        const words = text(node).trim();

        if (!words || node.children.some(hasLink)) {
          return;
        }

        const id = typeof node.properties?.id === "string" ? node.properties.id : slug(words, taken);

        return {
          ...node,
          properties: { ...node.properties, id },
          children: [h("a", { className: ["anchor"], href: `#${id}`, ariaLabel: words + ANCHOR }, [...node.children])],
        };
      },
    },
  };
}

/**
 * Sets a table in a box of its own, which scrolls it sideways on a narrow screen, so the
 * table itself can fill the column; and lets the keyboard reach it, as the keys scroll
 * the box around whatever has focus, as they do the code blocks. A table with no name of
 * its own is named by its caption or else the heading above it, its box a region, so
 * that a screen reader says what it has landed on.
 */
const scrollableTables = {
  name: "scrollable-tables",
  element: {
    filter: ["table"],
    visit(node: Readonly<Element>, ctx: { parent: (node: Readonly<Element>) => { children: Node[] } | undefined; indexOf: (node: Readonly<Element>) => number | undefined }): Element {
      const table = { ...node, properties: { ...node.properties, tabIndex: 0 } };
      const caption = node.children.find((child): child is Element => child.type === "element" && (child as Element).tagName === "caption");
      const siblings = ctx.parent(node)?.children ?? [];
      const heading = siblings.slice(0, ctx.indexOf(node) ?? 0).findLast((sibling): sibling is Element => sibling.type === "element" && /^h[1-6]$/.test((sibling as Element).tagName));
      const name = text(caption ?? heading ?? { type: "text", value: "" }).trim();

      return h("div", { className: ["table-box"], ...(name ? { role: "region", ariaLabel: name } : {}) }, [table]);
    },
  },
};

/**
 * A link and the comma or full stop right after it kept on one line, as Glue.astro does
 * on the pages: a browser may break between a link's closing icon and the mark after
 * it, which then starts the next line alone. Only the closing marks join the link; the
 * rest of the text wraps as usual.
 */
const gluedMarks = {
  name: "glued-marks",
  element: {
    filter: ["p", "li", "td", "dd", "figcaption"],
    visit(node: Readonly<Element>): Element | void {
      const out: Node[] = [];
      let changed = false;

      node.children.forEach((child, i) => {
        const before = out.at(-1);
        const marks = child.type === "text" ? /^[,.;:!?)\]、。，．！？）」』】・،؛؟…]+/u.exec((child as Text).value)?.[0] : undefined;

        if (marks && i > 0 && before?.type === "element" && (before as Element).tagName === "a" && short(text(before).replace(HINT, ""))) {
          const rest = (child as Text).value.slice(marks.length);

          out[out.length - 1] = h("span", { className: ["glue"] }, [before, { type: "text", value: marks }]);

          if (rest) {
            out.push({ type: "text", value: rest });
          }

          changed = true;

          return;
        }

        out.push(child);
      });

      return changed ? { ...node, children: out } : undefined;
    },
  },
};

/**
 * The integration that adds the plugins to Astro's Markdown processor.
 *
 * @param site - The site's own address, such as https://ouss.es
 * @returns The integration
 */
export default function proseLinks(site: string): AstroIntegration {
  const external = {
    name: "external-links",
    element: {
      filter: ["a"],
      visit(node: Readonly<Element>): Element | void {
        if (!leaves(node.properties?.href, site)) {
          return;
        }

        return {
          ...node,
          properties: { ...node.properties, className: [...classes(node), "ext"], target: "_blank", rel: ["noopener", "noreferrer"] },
          children: decorated(node.children),
        };
      },
    },
  };

  const internal = {
    name: "internal-links",
    element: {
      filter: ["a"],
      visit(node: Readonly<Element>): Element | void {
        const href = node.properties?.href;

        // Not a link that leaves (it has its arrow), to a place on the same page, or by
        // any other scheme than email and the web's: a web address that doesn't leave
        // is the site's own, however its case is written.
        if (typeof href !== "string" || href.startsWith("#") || leaves(href, site)) {
          return;
        }

        const mail = /^mailto:/i.test(href);

        if (!mail && !WEB.test(href) && /^[a-z][\w+.-]*:/i.test(href)) {
          return;
        }

        return { ...node, children: [...node.children, linkIcon(mail ? "mail" : "page")] };
      },
    },
  };

  return satteri("prose-links", {
    plugins: [external, internal, headingLinks, scrollableTables, gluedMarks],
    files: ["src/lib/prose-links.ts", "src/lib/satteri.ts", "src/lib/glue.ts", "src/lib/tail.ts"],
  });
}
