import { describe, expect, it } from "vitest";

import { QUOTE, quoteLink, textDirective } from "~/lib/quote-link";



const PAGE = "https://ouss.es/p/posts/agentic-coding/";

describe("quote-link", () => {
  it("names a passage by its words, percent-encoded", () => {
    expect(textDirective({ textStart: "the cost of not writing it" })).toBe("text=the%20cost%20of%20not%20writing%20it");
    // Without the spaces a selection's ends may take in.
    expect(textDirective({ textStart: " problem is that counting " })).toBe("text=problem%20is%20that%20counting");
  });

  it("encodes the directive's own marks inside its parts, and sets the parts around them", () => {
    expect(textDirective({ prefix: "x-y", textStart: "a, b", textEnd: "c & d", suffix: "e" })).toBe("text=x%2Dy-,a%2C%20b,c%20%26%20d,-e");
  });

  it("links to the passage, after the section it is in, kept on its page", () => {
    expect(quoteLink(PAGE, "checks-and-their-limits", { textStart: "faster" })).toBe(`${PAGE}?${QUOTE}#checks-and-their-limits:~:text=faster`);
  });

  it("links to the passage alone where there is no section, and to the section where the passage can't be named", () => {
    expect(quoteLink(PAGE, "", { textStart: "faster" })).toBe(`${PAGE}?quote#:~:text=faster`);
    expect(quoteLink(PAGE, "checks-and-their-limits", null)).toBe(`${PAGE}?quote#checks-and-their-limits`);
    expect(quoteLink(PAGE, "", null)).toBe(`${PAGE}?quote`);
  });
});
