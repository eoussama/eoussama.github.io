/*
 * A link to a passage of a page, to share what was selected (scripts/quote.ts): the
 * page, the passage as a text fragment names it (its words, and what comes before and
 * after where they aren't unique) in its query, and the section the passage is in.
 * Opened, the page finds the passage, selects it as the reader would have and brings it
 * into view (scripts/quote.ts). Where it can't be found, or without scripts, the link
 * still goes to the section.
 *
 * The passage is not the browser's own text fragment (#:~:text=), which the browser
 * would find and mark by itself: its mark doesn't look like the selection it was made
 * from (in Chrome, it is only as tall as the letters), and browsers hide it from
 * scripts. In the query, the page's head reads it too (Base.astro): a first visit to an
 * English page stays on it rather than go on to the browser's language, where the
 * passage would be lost, and its text doesn't rise in (scripts/reveal.ts), which would
 * take apart the words looked for.
 *
 * Each part of the passage is a field of the query of its own, as plain text: the site's
 * scripts write the query again as they change it (the list drawer, the analytics tags),
 * which keeps a field's text as it is but not a text fragment's own escapes.
 *
 * A browser's own link to a passage (#:~:text=, as Chrome's "Copy link to highlight"
 * writes it) is read too, where the browser lets a page see it: Chrome, in the
 * navigation's address. The page selects that passage as it does its own.
 */

/** The passage, as a text fragment names it: its words, and what comes before and after where they aren't unique. */
export type TextFragment = {
  textStart: string;
  textEnd?: string;
  prefix?: string;
  suffix?: string;
};

/** The query a link to a passage carries its words in, the field that marks it as one. */
export const QUOTE = "quote";

/** The query's fields, for each part of the passage. */
const FIELDS = { textStart: QUOTE, textEnd: `${QUOTE}-end`, prefix: `${QUOTE}-prefix`, suffix: `${QUOTE}-suffix` } as const;

/**
 * The link to a passage.
 *
 * @param page - The page's address, its query and fragment left out
 * @param section - The id of the heading the passage comes after, or ""
 * @param fragment - The passage, or null where it couldn't be named (the section stands in)
 * @returns The link
 */
export function quoteLink(page: string, section: string, fragment: TextFragment | null): string {
  const query = new URLSearchParams();

  for (const [part, field] of Object.entries(FIELDS)) {
    // Without the spaces a selection's ends may take in.
    const text = fragment?.[part as keyof TextFragment]?.trim();

    if (text) {
      query.set(field, text);
    }
  }

  return `${page}?${query.toString() || QUOTE}${section && `#${section}`}`;
}

/**
 * The passage a page's address asks for.
 *
 * @param search - The address's query
 * @returns The passage, or null where none is asked for
 */
export function askedPassage(search: string): TextFragment | null {
  const query = new URLSearchParams(search);
  const textStart = query.get(FIELDS.textStart);

  return textStart
    ? { textStart, textEnd: query.get(FIELDS.textEnd) ?? "", prefix: query.get(FIELDS.prefix) ?? "", suffix: query.get(FIELDS.suffix) ?? "" }
    : null;
}

/**
 * The passage a browser's own link to one asks for: the first text directive of its
 * fragment (#:~:text=[prefix-,]start[,end][,-suffix]).
 *
 * @param address - The address, its fragment's directives included
 * @returns The passage, or null where none is asked for, or it can't be read
 */
export function directivePassage(address: string): TextFragment | null {
  const directive = address.split(":~:")[1]?.split("&").find(part => part.startsWith("text="));

  if (!directive) {
    return null;
  }

  const parts = directive.slice("text=".length).split(",");
  // Marked by their dashes, and only beside the passage's own words.
  const prefix = parts.length > 1 && parts[0]!.endsWith("-") ? parts.shift()!.slice(0, -1) : "";
  const suffix = parts.length > 1 && parts.at(-1)!.startsWith("-") ? parts.pop()!.slice(1) : "";

  if (parts.length > 2) {
    return null;
  }

  try {
    const [textStart, textEnd = ""] = parts.map(decodeURIComponent);

    return textStart ? { textStart, textEnd, prefix: decodeURIComponent(prefix), suffix: decodeURIComponent(suffix) } : null;
  }
  catch {
    // A stray "%".
    return null;
  }
}
