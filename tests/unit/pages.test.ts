import type { Entry } from "../stubs/astro-content";

import { beforeEach, describe, expect, it } from "vitest";

import { getPage, randomLink, sections } from "~/lib/pages";

import { clearCollections, getCollection, setCollection } from "../stubs/astro-content";



/**
 * A page's entry, as the pages collection holds it.
 *
 * @param id - Its id, "<page>/<language>"
 * @returns The entry
 */
function page(id: string): Entry {
  return { id, data: { label: "Now", title: id, description: `The ${id} page.` }, body: `Text of ${id}.` };
}

beforeEach(() => {
  clearCollections();
});

describe("randomLink", () => {
  it("links to the random page, with the site's own pages it may pick", () => {
    expect(randomLink("en")).toStrictEqual({ "href": "/p/random/", "data-random": "[\"/p/now/\",\"/p/cv/\"]" });
  });

  it("stays in the link's language", () => {
    expect(randomLink("ja")).toStrictEqual({ "href": "/p/ja/random/", "data-random": "[\"/p/ja/now/\",\"/p/ja/cv/\"]" });
  });
});

describe("getPage", () => {
  beforeEach(() => {
    setCollection("pages", [page("now/en"), page("cv/fr"), page("now/fr"), page("cv/en"), page("nowadays/ja")]);
  });

  it("gives a page in the language asked for", async () => {
    const { entry, lang } = await getPage("now", "fr");

    expect(entry.id).toBe("now/fr");
    expect(lang).toBe("fr");
  });

  it("falls back on English where the page isn't written in that language", async () => {
    const { entry, lang } = await getPage("now", "ja");

    expect(entry.id).toBe("now/en");
    expect(lang).toBe("en");
  });

  it("gives the English page in English", async () => {
    const { entry, lang } = await getPage("cv", "en");

    expect(entry.id).toBe("cv/en");
    expect(lang).toBe("en");
  });

  it("reads only the page's own entries", async () => {
    await getPage("now", "ja");

    const [name, filter] = getCollection.mock.calls[0]!;

    expect(name).toBe("pages");
    expect(filter!(page("now/en"))).toBe(true);
    expect(filter!(page("now/ja"))).toBe(true);
    expect(filter!(page("nowadays/ja"))).toBe(false);
    expect(filter!(page("cv/en"))).toBe(false);
    expect(filter!(page("en/now"))).toBe(false);
  });

  it("needs no English text when the page is written in the language asked for", async () => {
    setCollection("pages", [page("cv/fr")]);

    const { entry, lang } = await getPage("cv", "fr");

    expect(entry.id).toBe("cv/fr");
    expect(lang).toBe("fr");
  });

  it("fails for a page with neither the language asked for nor English", async () => {
    setCollection("pages", [page("cv/fr"), page("now/ja")]);

    await expect(getPage("cv", "ja")).rejects.toThrow(new Error("No English text for the page \"cv\"."));
    await expect(getPage("now", "fr")).rejects.toThrow(new Error("No English text for the page \"now\"."));
  });
});

describe("sections", () => {
  it("cuts a page at each \"##\" heading, its id and words becoming the row's", () => {
    const html = "<p>Before any heading.</p>\n<h2 id=\"work\">Work</h2>\n<p>A job.</p>\n<h2 id=\"school\">School</h2><p>A degree.</p>";

    expect(sections(html)).toStrictEqual([
      { id: "work", heading: "Work", html: "<p>A job.</p>" },
      { id: "school", heading: "School", html: "<p>A degree.</p>" },
    ]);
  });

  it("finds the id among the heading's other attributes", () => {
    expect(sections("<h2 class=\"a\" id=\"first\" data-x=\"y\">One</h2><p>1</p><h2\nid=\"second\">Two</h2><p>2</p>")).toStrictEqual([
      { id: "first", heading: "One", html: "<p>1</p>" },
      { id: "second", heading: "Two", html: "<p>2</p>" },
    ]);
  });

  it("reads a heading as plain text: no tags, entities undone, trimmed", () => {
    const html = "<h2 id=\"music\">  Rock &#x27;n&#39; <em>roll</em> &amp; blues &amp; <a href=\"/x\">more</a>  </h2>";

    expect(sections(html)).toStrictEqual([{ id: "music", heading: "Rock 'n' roll & blues & more", html: "" }]);
  });

  it("takes a heading's own id, not one inside another attribute's name", () => {
    expect(sections("<h2 data-id=\"not\" id=\"own\">Own</h2><p>1</p>")).toStrictEqual([{ id: "own", heading: "Own", html: "<p>1</p>" }]);
    expect(sections("<h2 data-id=\"not\">None</h2><p>1</p>")).toStrictEqual([]);
  });

  it("reads a heading over several lines", () => {
    expect(sections("<h2 id=\"long\">A long\nheading</h2>\n<p>Text.</p>")).toStrictEqual([{ id: "long", heading: "A long\nheading", html: "<p>Text.</p>" }]);
  });

  it("keeps smaller headings inside their section", () => {
    expect(sections("<h2 id=\"a\">A</h2><h3 id=\"b\">B</h3><p>x</p><h2x>not a heading</h2x>")).toStrictEqual([
      { id: "a", heading: "A", html: "<h3 id=\"b\">B</h3><p>x</p><h2x>not a heading</h2x>" },
    ]);
  });

  it("leaves out a heading with no id, and the text under it", () => {
    expect(sections("<h2 id=\"a\">A</h2><p>x</p><h2>Plain</h2><p>y</p><h2 class=\"b\">Classy</h2><p>z</p>")).toStrictEqual([
      { id: "a", heading: "A", html: "<p>x</p>" },
    ]);
  });

  it("finds no sections in a page with no headings", () => {
    expect(sections("<p>Only text.</p>")).toStrictEqual([]);
    expect(sections("")).toStrictEqual([]);
  });
});
