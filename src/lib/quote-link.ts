/*
 * A link to a passage of a page, to share what was selected (scripts/quote.ts): the
 * page, then the section the passage is in, then the passage itself as a text fragment
 * (#:~:text=…), which browsers find, scroll to and highlight on their own. Where a
 * browser can't match the text, it still goes to the section.
 *
 * The link carries ?quote: a first visit to an English page goes on to the browser's
 * language (Base.astro), and no script can carry a text fragment along, as browsers
 * hide it from them; a link to a passage stays on the page it was copied from.
 */

/** The passage, as a text fragment names it: its words, and what comes before and after where they aren't unique. */
export type TextFragment = {
  textStart: string;
  textEnd?: string;
  prefix?: string;
  suffix?: string;
};

/** The query a link to a passage carries, which keeps it on its page. */
export const QUOTE = "quote";

/**
 * Encodes a part of a text fragment: without the spaces at its ends, percent-encoded,
 * "-" too, which with "," and "&" is the fragment's own syntax.
 *
 * @param text - The part
 * @returns It, encoded
 */
function part(text: string): string {
  return encodeURIComponent(text.trim()).replace(/-/g, "%2D");
}

/**
 * A passage as a text directive: text=[prefix-,]start[,end][,-suffix].
 *
 * @param fragment - The passage
 * @returns The directive
 */
export function textDirective(fragment: TextFragment): string {
  const parts = [
    fragment.prefix && `${part(fragment.prefix)}-`,
    part(fragment.textStart),
    fragment.textEnd && part(fragment.textEnd),
    fragment.suffix && `-${part(fragment.suffix)}`,
  ];

  return `text=${parts.filter(Boolean).join(",")}`;
}

/**
 * The link to a passage.
 *
 * @param page - The page's address, its query and fragment left out
 * @param section - The id of the heading the passage comes after, or ""
 * @param fragment - The passage, or null where it couldn't be named (the section stands in)
 * @returns The link
 */
export function quoteLink(page: string, section: string, fragment: TextFragment | null): string {
  const directive = fragment ? `:~:${textDirective(fragment)}` : "";
  const hash = section || directive ? `#${section}${directive}` : "";

  return `${page}?${QUOTE}${hash}`;
}
