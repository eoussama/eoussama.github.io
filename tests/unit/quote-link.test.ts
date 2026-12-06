import { describe, expect, it } from "vitest";

import { askedPassage, QUOTE, quoteLink } from "~/lib/quote-link";



const PAGE = "https://ouss.es/p/posts/agentic-coding/";

describe("quote-link", () => {
  it("links to the passage's words in its query, then to the section it is in", () => {
    expect(quoteLink(PAGE, "checks-and-their-limits", { textStart: "the cost of not writing it" })).toBe(`${PAGE}?${QUOTE}=the+cost+of+not+writing+it#checks-and-their-limits`);
    // Without the spaces a selection's ends may take in.
    expect(quoteLink(PAGE, "", { textStart: " problem is that counting " })).toBe(`${PAGE}?quote=problem+is+that+counting`);
  });

  it("gives each part of the passage a field of its own, its marks kept as text", () => {
    expect(quoteLink(PAGE, "", { prefix: "x-y", textStart: "a, b", textEnd: "c & d", suffix: "e" })).toBe(`${PAGE}?quote=a%2C+b&quote-end=c+%26+d&quote-prefix=x-y&quote-suffix=e`);
  });

  it("links to the section where the passage can't be named, and to the page where there is no section either", () => {
    expect(quoteLink(PAGE, "checks-and-their-limits", null)).toBe(`${PAGE}?quote#checks-and-their-limits`);
    expect(quoteLink(PAGE, "", null)).toBe(`${PAGE}?quote`);
  });

  it("reads the passage a link asks for back", () => {
    const passage = { prefix: "x-y", textStart: "a, b", textEnd: "c & d", suffix: "e" };

    expect(askedPassage(new URL(quoteLink(PAGE, "s", passage)).search)).toEqual(passage);
    expect(askedPassage("?list=posts&quote=faster")).toEqual({ textStart: "faster", textEnd: "", prefix: "", suffix: "" });
  });

  it("reads it the same once the site's scripts have written the query again", () => {
    const query = new URLSearchParams(new URL(quoteLink(PAGE, "", { textStart: "the cost, not-writing", suffix: "it" })).search);

    // As the list drawer and the analytics tags do.
    query.set("list", "posts");
    query.delete("list");

    expect(askedPassage(`?${query}`)).toEqual({ textStart: "the cost, not-writing", textEnd: "", prefix: "", suffix: "it" });
  });

  it("reads no passage from a link to a section, or to a page", () => {
    expect(askedPassage("?quote")).toBeNull();
    expect(askedPassage("?quote=")).toBeNull();
    expect(askedPassage("")).toBeNull();
    expect(askedPassage("?misquote=faster")).toBeNull();
  });
});
