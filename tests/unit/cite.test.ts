import { describe, expect, it } from "vitest";

import { cite } from "~/lib/cite";



const URL = "https://ouss.es/p/posts/agentic-coding/";

/**
 * A post's citations, by format.
 *
 * @param title - The post's title
 * @param date - When it was published, as YYYY-MM-DD
 * @returns Its citations, by format
 */
function cited(title: string, date: string) {
  return Object.fromEntries(cite({ title, date: new Date(`${date}T00:00:00Z`), url: URL, slug: "agentic-coding" }).map(c => [c.format, c]));
}

describe("cite", () => {
  const { apa, mla, chicago, bibtex } = cited("Coding in the era of agentic coding", "2026-03-04");

  it("cites a post in APA, its site's name left out as it is the author's", () => {
    expect(apa!.name).toBe("APA");
    expect(apa!.text).toBe("Essamadi, O. (2026, March 4). Coding in the era of agentic coding. https://ouss.es/p/posts/agentic-coding/");
    // Nothing in it is in italics: it is copied as text alone.
    expect(apa!.html).toBe("");
  });

  it("cites a post in MLA, the site in italics, the address without its scheme", () => {
    expect(mla!.text).toBe("Essamadi, Oussama. “Coding in the era of agentic coding.” Oussama Essamadi, 4 Mar. 2026, ouss.es/p/posts/agentic-coding/.");
    expect(mla!.html).toBe("Essamadi, Oussama. “Coding in the era of agentic coding.” <i>Oussama Essamadi</i>, 4 Mar. 2026, ouss.es/p/posts/agentic-coding/.");
  });

  it("cites a post in Chicago, the site in italics followed by (blog)", () => {
    expect(chicago!.text).toBe("Essamadi, Oussama. “Coding in the era of agentic coding.” Oussama Essamadi (blog), March 4, 2026. https://ouss.es/p/posts/agentic-coding/.");
    expect(chicago!.html).toBe("Essamadi, Oussama. “Coding in the era of agentic coding.” <i>Oussama Essamadi</i> (blog), March 4, 2026. https://ouss.es/p/posts/agentic-coding/.");
  });

  it("cites a post in BibTeX, its title braced, with no HTML", () => {
    expect(bibtex!.text).toBe([
      "@misc{essamadi2026:agentic-coding,",
      "  author = {Essamadi, Oussama},",
      "  title = {{Coding in the era of agentic coding}},",
      "  year = {2026},",
      "  month = mar,",
      "  howpublished = {\\url{https://ouss.es/p/posts/agentic-coding/}},",
      "  note = {Blog post},",
      "}",
    ].join("\n"));
    expect(bibtex!.html).toBe("");
  });

  it("ends a title that ends in its own mark without a period", () => {
    const { apa: asked, mla: quotedAsk } = cited("Faster, and then what?", "2026-09-01");

    expect(asked!.text).toBe("Essamadi, O. (2026, September 1). Faster, and then what? https://ouss.es/p/posts/agentic-coding/");
    // MLA abbreviates September as Sept.
    expect(quotedAsk!.text).toBe("Essamadi, Oussama. “Faster, and then what?” Oussama Essamadi, 1 Sept. 2026, ouss.es/p/posts/agentic-coding/.");
  });

  it("makes a title's own quotation marks single, and escapes what HTML and TeX read as their own", () => {
    const { mla: marks, bibtex: tex } = cited("The “AI” & <you>: 100% #1_x {y} ~^\\", "2026-05-20");

    expect(marks!.text).toContain("“The ‘AI’ & <you>: 100% #1_x {y} ~^\\.” Oussama Essamadi, 20 May 2026,");
    expect(marks!.html).toContain("“The ‘AI’ &amp; &lt;you&gt;: 100% #1_x {y} ~^\\.” <i>Oussama Essamadi</i>");
    expect(tex!.text).toContain("title = {{The “AI” \\& <you>: 100\\% \\#1\\_x \\{y\\} \\textasciitilde{}\\textasciicircum{}\\textbackslash{}}},");
    expect(tex!.text).toContain("month = may,");
  });
});
