import type { Node, Plugin } from "../satteri";

import { describe, expect, it } from "vitest";

import proseLinks from "~/lib/prose-links";

import { printsFiles, setUp } from "../satteri";



const SITE = "https://ouss.es";

/**
 * Builds an element.
 *
 * @param tagName - Its tag
 * @param properties - Its attributes
 * @param children - What it holds
 * @returns The element
 */
function el(tagName: string, properties: Record<string, unknown> = {}, children: Node[] = []): Node {
  return { type: "element", tagName, properties, children };
}

/**
 * Builds a text node.
 *
 * @param value - Its text
 * @returns The node
 */
function txt(value: string): Node {
  return { type: "text", value };
}

/** The arrow that ends a link that leaves the site. */
const ARROW = el("svg", { className: ["arrow"], width: 11, height: 11, viewBox: "0 0 11 11", ariaHidden: "true" }, [
  el("path", { d: "M2.5 8.5l6-6M3.5 2.5h5v5", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" }),
]);

/** The chevron that ends a link to another page of the site. */
const PAGE = el("svg", { className: ["lk-ic", "lk-page"], width: 11, height: 11, viewBox: "0 0 11 11", ariaHidden: "true" }, [
  el("path", { d: "M4 2.3l3.2 3.2L4 8.7", fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" }),
]);

/** The at sign that ends a link to an email address. */
const MAIL = el("svg", { className: ["lk-ic", "lk-mail"], width: 11, height: 11, viewBox: "0 0 11 11", ariaHidden: "true" }, [
  el("g", { fill: "none", stroke: "currentColor", strokeWidth: 1.25, strokeLinecap: "round" }, [
    el("circle", { cx: 5.5, cy: 5.5, r: 1.9 }),
    el("path", { d: "M7.4 3.8v2.3a1.25 1.25 0 0 0 2.5 0v-.6a4.4 4.4 0 1 0-1.75 3.5" }),
  ]),
]);

/** What screen readers hear at the end of a link that leaves the site. */
const HINT = el("span", { className: ["sr"] }, [txt(" (opens in a new tab)")]);

/**
 * What the integration adds to Sätteri, in order.
 *
 * @returns The plugins
 */
function plugins(): unknown[] {
  const options = { hastPlugins: [] as unknown[] };

  setUp(proseLinks(SITE), { name: "satteri", options });

  return options.hastPlugins;
}

/**
 * One of the plugins the integration adds, by name; the heading links' is made fresh.
 *
 * @param name - The plugin's name
 * @returns The plugin
 */
function plugin(name: string): Plugin {
  const all = plugins().map(entry => (typeof entry === "function" ? entry() : entry) as Plugin);

  return all.find(entry => entry.name === name)!;
}

/**
 * Hands an element to one of the plugins.
 *
 * @param name - The plugin's name
 * @param node - The element
 * @returns What the plugin makes of it
 */
function visit(name: string, node: Node): unknown {
  return plugin(name).element.visit(node);
}

/**
 * A link that leaves the site, as the plugin turns it out.
 *
 * @param href - Its address
 * @param children - What it holds, as turned out
 * @param className - Its classes
 * @returns The link
 */
function ext(href: string, children: Node[], className: string[] = ["ext"]): Node {
  return el("a", { href, className, target: "_blank", rel: ["noopener", "noreferrer"] }, [...children, HINT]);
}

/**
 * The end of a link that leaves the site: its last word, kept with the arrow.
 *
 * @param word - The word
 * @returns The span that holds them
 */
function tail(word: string): Node {
  return el("span", { className: ["ext-tail"] }, [txt(word), ARROW]);
}

describe("proseLinks", () => {
  it("names itself", () => {
    expect(proseLinks(SITE).name).toBe("prose-links");
  });

  it("adds its plugins to Sätteri's, in order, the heading links' made fresh for each document", () => {
    const options = { hastPlugins: ["before"] as unknown[] };

    setUp(proseLinks(SITE), { name: "satteri", options });

    const [before, external, internal, headings, tables, glued] = options.hastPlugins as [string, Plugin, Plugin, () => Plugin, Plugin, Plugin];

    expect(options.hastPlugins).toHaveLength(6);
    expect(before).toBe("before");
    expect([external.name, external.element.filter]).toStrictEqual(["external-links", ["a"]]);
    expect([internal.name, internal.element.filter]).toStrictEqual(["internal-links", ["a"]]);
    expect(typeof headings).toBe("function");
    expect([headings().name, headings().element.filter]).toStrictEqual(["heading-links", ["h2", "h3", "h4", "h5", "h6"]]);
    expect(headings()).not.toBe(headings());
    expect([tables.name, tables.element.filter]).toStrictEqual(["scrollable-tables", ["table"]]);
    expect([glued.name, glued.element.filter]).toStrictEqual(["glued-marks", ["p", "li", "td", "dd", "figcaption"]]);
  });

  it("fingerprints its files, so the posts are drawn anew when one changes", () => {
    expect(printsFiles(proseLinks(SITE))).toBe(true);
  });

  it("fails when Markdown is no longer Sätteri's", () => {
    const message = "prose-links: Markdown is no longer rendered by Sätteri; port the plugin.";

    expect(() => setUp(proseLinks(SITE), { name: "remark", options: { hastPlugins: [] } })).toThrow(new Error(message));
    expect(() => setUp(proseLinks(SITE), undefined)).toThrow(new Error(message));
  });
});

describe("the external links plugin", () => {
  it("opens a link that leaves the site in a new tab, its last word kept with the arrow", () => {
    expect(visit("external-links", el("a", { href: "https://example.com/docs" }, [txt("Read the docs")]))).toStrictEqual(
      ext("https://example.com/docs", [txt("Read the "), tail("docs")]),
    );
  });

  it("keeps the link's own classes", () => {
    expect(visit("external-links", el("a", { href: "https://example.com", className: "button" }, [txt("Go")]))).toStrictEqual(
      ext("https://example.com", [tail("Go")], ["button", "ext"]),
    );
    expect(visit("external-links", el("a", { href: "https://example.com", className: ["a", "b"] }, [txt("Go")]))).toStrictEqual(
      ext("https://example.com", [tail("Go")], ["a", "b", "ext"]),
    );
  });

  it("takes any http address on another origin as leaving, its scheme in any case", () => {
    for (const href of ["http://example.com", "HTTPS://Example.com/x", "http://ouss.es/x", "https://www.ouss.es", "https://ouss.es:8443/", "https://ouss.es.example.com/"]) {
      expect(visit("external-links", el("a", { href }, [txt("Go")]))).toStrictEqual(ext(href, [tail("Go")]));
    }
  });

  it("leaves a link that stays on the site, or isn't a web address, alone", () => {
    for (const href of ["https://ouss.es", "https://ouss.es/p/x", "HTTPS://OUSS.ES/p/x", "/p/x", "#top", "mailto:me@example.com", "//example.com", "ftp://example.com", " https://example.com", 404, undefined]) {
      expect(visit("external-links", el("a", { href }, [txt("Go")]))).toBeUndefined();
    }

    expect(visit("external-links", { type: "element", tagName: "a", children: [txt("Go")] })).toBeUndefined();
  });

  it("fails on a web address that doesn't read, naming it", () => {
    for (const href of ["https://", "https://exa mple.com/x", "http://[bad"]) {
      const message = `prose-links: "${href}" is not an address a link can go to.`;

      expect(() => visit("external-links", el("a", { href }, [txt("Go")]))).toThrow(new Error(message));
      expect(() => visit("internal-links", el("a", { href }, [txt("Go")]))).toThrow(new Error(message));
    }
  });

  it("keeps only a short last word with the arrow, cutting a long one at a break", () => {
    expect(visit("external-links", el("a", { href: "https://github.com" }, [txt("See github.com/eoussama/portfolio")]))).toStrictEqual(
      ext("https://github.com", [txt("See github.com/eoussama/"), tail("portfolio")]),
    );
  });

  it("cuts a long word with no break in it to its last few letters", () => {
    expect(visit("external-links", el("a", { href: "https://example.com" }, [txt("Supercalifragilisticexpialidocious")]))).toStrictEqual(
      ext("https://example.com", [txt("Supercalifragilisticexpial"), tail("idocious")]),
    );
  });

  it("weighs the last word without the spaces after it, and drops them", () => {
    expect(visit("external-links", el("a", { href: "https://example.com" }, [txt("an abcdefghijklmn  ")]))).toStrictEqual(
      ext("https://example.com", [txt("an "), tail("abcdefghijklmn")]),
    );
  });

  it("keeps the text before the last one as it is", () => {
    expect(visit("external-links", el("a", { href: "https://example.com" }, [el("em", {}, [txt("very")]), txt(" good")]))).toStrictEqual(
      ext("https://example.com", [el("em", {}, [txt("very")]), txt(" "), tail("good")]),
    );
  });

  it("adds the bare arrow after a link that doesn't end in text", () => {
    expect(visit("external-links", el("a", { href: "https://example.com" }, [txt("the "), el("code", {}, [txt("npm")])]))).toStrictEqual(
      ext("https://example.com", [txt("the "), el("code", {}, [txt("npm")]), ARROW]),
    );
    expect(visit("external-links", el("a", { href: "https://example.com" }, []))).toStrictEqual(ext("https://example.com", [ARROW]));
  });

  it("keeps a link of blank text whole", () => {
    expect(visit("external-links", el("a", { href: "https://example.com" }, [txt("   ")]))).toStrictEqual(ext("https://example.com", [tail("")]));
  });
});

describe("the internal links plugin", () => {
  it("ends a link to another page of the site in a chevron", () => {
    for (const href of ["/p/posts/x", "notes", "./a:b", "https://ouss.es/p/x", "?page=2"]) {
      expect(visit("internal-links", el("a", { href, className: ["x"] }, [txt("a post")]))).toStrictEqual(el("a", { href, className: ["x"] }, [txt("a post"), PAGE]));
    }
  });

  it("takes the site's own address in any case as its own", () => {
    for (const href of ["HTTPS://OUSS.ES/p/x", "https://Ouss.es/p/x"]) {
      expect(visit("internal-links", el("a", { href }, [txt("a post")]))).toStrictEqual(el("a", { href }, [txt("a post"), PAGE]));
    }
  });

  it("ends a link to an email address in an at sign, its scheme in any case", () => {
    expect(visit("internal-links", el("a", { href: "mailto:me@ouss.es" }, [txt("me")]))).toStrictEqual(el("a", { href: "mailto:me@ouss.es" }, [txt("me"), MAIL]));
    expect(visit("internal-links", el("a", { href: "MAILTO:me@ouss.es" }, [txt("me")]))).toStrictEqual(el("a", { href: "MAILTO:me@ouss.es" }, [txt("me"), MAIL]));
  });

  it("leaves a link that leaves, one to the same page, or one by another scheme alone", () => {
    for (const href of ["https://example.com/x", "#section", "tel:+212600000000", "javascript:void(0)", "x-y.z+1:rest", 404, undefined]) {
      expect(visit("internal-links", el("a", { href }, [txt("Go")]))).toBeUndefined();
    }

    expect(visit("internal-links", { type: "element", tagName: "a", children: [txt("Go")] })).toBeUndefined();
  });
});

describe("the heading links plugin", () => {
  /**
   * A heading, as the plugin turns it out.
   *
   * @param tagName - Its tag
   * @param properties - Its attributes, its address among them
   * @param label - Its text, as the link names it
   * @param children - What it held
   * @returns The heading
   */
  function linked(tagName: string, properties: Record<string, unknown> & { id: string }, label: string, children: Node[]): Node {
    return el(tagName, properties, [el("a", { className: ["anchor"], href: `#${properties.id}`, ariaLabel: `${label}, link to this section` }, children)]);
  }

  it("makes a heading a link to itself, by an address made of its words", () => {
    expect(visit("heading-links", el("h2", {}, [txt("Hello, World!")]))).toStrictEqual(linked("h2", { id: "hello-world" }, "Hello, World!", [txt("Hello, World!")]));
  });

  it("reads the heading's text through what it holds, trimmed", () => {
    const children = [txt("  Use "), el("code", {}, [txt("npm")]), { type: "comment", value: "hidden" }, txt(" now ")];

    expect(visit("heading-links", el("h3", { className: ["x"] }, children))).toStrictEqual(linked("h3", { className: ["x"], id: "use-npm-now" }, "Use npm now", children));
  });

  it("keeps letters of any script, numbers, underscores and hyphens in the address", () => {
    expect(visit("heading-links", el("h4", {}, [txt("Café & Ünïcode_x 2-B")]))).toStrictEqual(linked("h4", { id: "café--ünïcode_x-2-b" }, "Café & Ünïcode_x 2-B", [txt("Café & Ünïcode_x 2-B")]));
    expect((visit("heading-links", el("h5", {}, [txt("Café")])) as Node).properties!.id).toBe("café");
  });

  it("keeps an address the heading already has", () => {
    expect(visit("heading-links", el("h2", { id: "custom" }, [txt("Words")]))).toStrictEqual(linked("h2", { id: "custom" }, "Words", [txt("Words")]));
  });

  it("gives an address to a heading whose id isn't text", () => {
    expect(visit("heading-links", el("h2", { id: 5 }, [txt("Five")]))).toStrictEqual(linked("h2", { id: "five" }, "Five", [txt("Five")]));
    expect(visit("heading-links", { type: "element", tagName: "h2", children: [txt("Bare")] })).toStrictEqual(linked("h2", { id: "bare" }, "Bare", [txt("Bare")]));
  });

  it("numbers the same words as they come again, as GitHub does", () => {
    const { visit: link } = plugin("heading-links").element;
    const ids = ["A", "A", "A-1", "A", "B"].map(words => (link(el("h2", {}, [txt(words)])) as Node).properties!.id);

    expect(ids).toStrictEqual(["a", "a-1", "a-1-1", "a-2", "b"]);
  });

  it("numbers words past every address already taken", () => {
    const { visit: link } = plugin("heading-links").element;
    const ids = ["A", "A-1", "A"].map(words => (link(el("h2", {}, [txt(words)])) as Node).properties!.id);

    expect(ids).toStrictEqual(["a", "a-1", "a-2"]);
  });

  it("starts each document's addresses afresh", () => {
    expect((visit("heading-links", el("h2", {}, [txt("A")])) as Node).properties!.id).toBe("a");
    expect((visit("heading-links", el("h2", {}, [txt("A")])) as Node).properties!.id).toBe("a");
  });

  it("leaves a heading with no words, or with a link in it, alone", () => {
    expect(visit("heading-links", el("h2", {}, []))).toBeUndefined();
    expect(visit("heading-links", el("h2", {}, [txt("  ")]))).toBeUndefined();
    expect(visit("heading-links", el("h2", {}, [txt("See "), el("a", { href: "/x" }, [txt("x")])]))).toBeUndefined();
    expect(visit("heading-links", el("h2", {}, [txt("See "), el("em", {}, [el("strong", {}, [el("a", { href: "/x" }, [txt("x")])])])]))).toBeUndefined();
    expect(visit("heading-links", el("h2", {}, [el("em", {}, [txt("See "), el("a", { href: "/x" }, [txt("x")])])]))).toBeUndefined();
  });
});

describe("the scrollable tables plugin", () => {
  /**
   * Hands a table to the plugin, among its siblings.
   *
   * @param table - The table
   * @param siblings - Its parent's children, or none when it has no parent
   * @param index - Where the table is among them, if Sätteri knows
   * @returns What the plugin makes of it
   */
  function scroll(table: Node, siblings: Node[] | undefined, index: number | undefined): unknown {
    return plugin("scrollable-tables").element.visit(table, { parent: () => (siblings ? { children: siblings } : undefined), indexOf: () => index });
  }

  const BODY = el("tbody", {}, [el("tr", {}, [el("td", {}, [txt("1")])])]);

  /**
   * A table that takes focus.
   *
   * @param children - What it holds
   * @returns The table
   */
  function focusable(children: Node[] = [BODY]): Node {
    return el("table", { className: ["wide"], tabIndex: 0 }, children);
  }

  /**
   * The box a table with no name scrolls in.
   *
   * @param table - The table
   * @returns The box
   */
  function boxed(table: Node): Node {
    return el("div", { className: ["table-box"] }, [table]);
  }

  /**
   * The box a named table scrolls in, a region by its name.
   *
   * @param name - Its name
   * @param table - The table
   * @returns The box
   */
  function region(name: string, table: Node): Node {
    return el("div", { className: ["table-box"], role: "region", ariaLabel: name }, [table]);
  }

  it("names a table by its caption, before any heading", () => {
    const children = [txt("\n"), el("caption", {}, [txt(" The "), el("em", {}, [txt("results")]), txt(" ")]), BODY];
    const table = el("table", { className: ["wide"] }, children);

    expect(scroll(table, [el("h2", {}, [txt("Heading")]), table], 1)).toStrictEqual(region("The results", focusable(children)));
  });

  it("names a table with no caption by the last heading before it", () => {
    const table = el("table", { className: ["wide"] }, [BODY]);
    const siblings = [el("h2", {}, [txt("First")]), el("p", {}, [txt("p")]), el("h3", {}, [txt(" Second ")]), txt("\n"), el("header", {}, [txt("Not one")]), table, el("h2", {}, [txt("After")])];

    expect(scroll(table, siblings, 5)).toStrictEqual(region("Second", focusable()));
  });

  it("takes any of the six headings", () => {
    const table = el("table", { className: ["wide"] }, [BODY]);

    expect(scroll(table, [el("h1", {}, [txt("One")]), table], 1)).toStrictEqual(region("One", focusable()));
    expect(scroll(table, [el("h6", {}, [txt("Six")]), table], 1)).toStrictEqual(region("Six", focusable()));
    expect(scroll(table, [el("h7", {}, [txt("Seven")]), el("hr"), el("xh2", {}, [txt("No")]), el("h2x", {}, [txt("No")]), table], 4)).toStrictEqual(boxed(focusable()));
  });

  it("boxes a table with no name in a box with none", () => {
    const table = el("table", { className: ["wide"] }, [BODY]);

    expect(scroll(table, undefined, undefined)).toStrictEqual(boxed(focusable()));
    expect(scroll(table, [el("p", {}, [txt("p")]), table], 1)).toStrictEqual(boxed(focusable()));
    expect(scroll(table, [table, el("h2", {}, [txt("After")])], 0)).toStrictEqual(boxed(focusable()));
    expect(scroll(table, [el("h2", {}, [txt("Before")]), table], undefined)).toStrictEqual(boxed(focusable()));
  });

  it("names no table by a blank caption, even under a heading", () => {
    const children = [el("caption", {}, [txt("  ")]), BODY];
    const table = el("table", { className: ["wide"] }, children);

    expect(scroll(table, [el("h2", {}, [txt("Heading")]), table], 1)).toStrictEqual(boxed(focusable(children)));
  });
});

describe("the glued marks plugin", () => {
  const LINK = el("a", { href: "/x" }, [txt("docs"), PAGE]);

  /**
   * Hands a block to the plugin.
   *
   * @param children - What it holds
   * @param tagName - Its tag
   * @returns What the plugin makes of it
   */
  function glue(children: Node[], tagName = "p"): unknown {
    return visit("glued-marks", el(tagName, { className: ["x"] }, children));
  }

  /**
   * A link and the marks after it, kept on one line.
   *
   * @param link - The link
   * @param marks - The marks
   * @returns The span that holds them
   */
  function glued(link: Node, marks: string): Node {
    return el("span", { className: ["glue"] }, [link, txt(marks)]);
  }

  it("keeps the closing marks after a link on its line, and lets the rest wrap", () => {
    expect(glue([txt("Read "), LINK, txt(", then more.")])).toStrictEqual(el("p", { className: ["x"] }, [txt("Read "), glued(LINK, ","), txt(" then more.")]));
  });

  it("keeps a run of marks, and adds no text when nothing follows them", () => {
    expect(glue([LINK, txt("?!).")], "li")).toStrictEqual(el("li", { className: ["x"] }, [glued(LINK, "?!).")]));
    expect(glue([LINK, txt("。」")], "td")).toStrictEqual(el("td", { className: ["x"] }, [glued(LINK, "。」")]));
  });

  it("glues each link in a block", () => {
    const other = el("a", { href: "/y" }, [txt("more")]);

    expect(glue([LINK, txt(", "), other, txt(".")])).toStrictEqual(el("p", { className: ["x"] }, [glued(LINK, ","), txt(" "), glued(other, ".")]));
  });

  it("weighs a link that leaves the site without what only screen readers hear", () => {
    // Twenty-two characters, as many as are glued, with the hint left out.
    const link = el("a", { href: "https://example.com" }, [txt("the full "), el("span", { className: ["ext-tail"] }, [txt("documentation"), ARROW]), HINT]);

    expect(glue([link, txt(".")])).toStrictEqual(el("p", { className: ["x"] }, [glued(link, ".")]));
  });

  it("glues a link of 22 characters, but not one of 23", () => {
    const fits = el("a", { href: "/x" }, [txt("abcdefghijklmnopqrstuv")]);
    const long = el("a", { href: "/x" }, [txt("abcdefghijklmnopqrstuvw")]);

    expect(glue([fits, txt(".")])).toStrictEqual(el("p", { className: ["x"] }, [glued(fits, ".")]));
    expect(glue([long, txt(".")])).toBeUndefined();
  });

  it("leaves a block with no link before a closing mark alone", () => {
    expect(glue([txt(", hi "), LINK])).toBeUndefined();
    expect(glue([LINK, txt(" and more.")])).toBeUndefined();
    expect(glue([LINK, el("strong", {}, [txt(",")])])).toBeUndefined();
    expect(glue([el("em", {}, [txt("docs")]), txt(".")])).toBeUndefined();
    expect(glue([LINK, txt(" "), txt(".")])).toBeUndefined();
    expect(glue([])).toBeUndefined();
  });

  it("glues a mark only to a link, not to the marks glued before it", () => {
    expect(glue([LINK, txt(","), txt(".")])).toStrictEqual(el("p", { className: ["x"] }, [glued(LINK, ","), txt(".")]));
  });
});
