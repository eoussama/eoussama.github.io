/*
 * A page's description for search engines and shared links: whole sentences, as many as
 * fit in the length search results show (about 160 characters). Widths are counted as
 * results draw them: a Japanese character is as wide as two Latin ones.
 */

const MAX = 160;
/** Shorter than this, a description says too little to stand on whole sentences alone. */
const MIN = 50;
/** Whole sentences that fill less of the length than this give way to whole words. */
const FILL = 90;

/** A sentence's end: a full stop, then a space or the end; or a Japanese or Arabic stop. */
const END = /(?<=[.!?…]["'”’»)]*)\s+|(?<=[。！？؟])/u;

/** Characters drawn two Latin characters wide: Japanese, Korean, Chinese, and full-width marks. */
const WIDE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}。、・ー「」！？（）：；，．]/u;

/** Words that cannot end a description, in the languages the site is written in. */
const DANGLING = new RegExp(`[\\s,;:–—(·-]+(?:${[
  "the a an in of and or to for with on at by from as that which is are its their this can will but so when who",
  "le la les de des du et à en un une",
  "el los las y del con por para",
  "il lo gli e di da per che",
  "في من على إلى مع ديال ف و",
].join(" ").split(" ").join("|")})$`, "iu");

/** Where a clause ends, for a cut to fall on. */
const CLAUSE = /[,;:،؛]/u;

const SEGMENTER = new Intl.Segmenter("en", { granularity: "grapheme" });

/**
 * A text's characters as they are drawn: an emoji made of several, or a letter and its
 * accents, is one, so that no cut falls inside it.
 *
 * @param text - The text
 * @returns Its characters
 */
function characters(text: string): string[] {
  return Array.from(SEGMENTER.segment(text), ({ segment }) => segment);
}

/**
 * How wide a text is drawn, a Japanese character counting for two.
 *
 * @param text - The text
 * @returns Its width, in Latin characters
 */
function width(text: string): number {
  let sum = 0;

  for (const char of characters(text)) {
    sum += WIDE.test(char) ? 2 : 1;
  }

  return sum;
}

/**
 * Text cut to whole words, at a clause where one falls near the end, and never on a
 * word that needs the next: "the memes they upload, the" gives "the memes they upload".
 *
 * @param text - The text
 * @returns The cut text, with an ellipsis
 */
function cutWords(text: string): string {
  const room = characters(text).slice(0, MAX);
  const space = room.lastIndexOf(" ");
  const kept = room.slice(0, space > MAX / 2 ? space : MAX - 1);
  const clause = kept.findLastIndex(char => CLAUSE.test(char));
  let cut = (clause >= MAX * 0.7 ? kept.slice(0, clause) : kept).join("");

  // One word at a time, while the rest still says enough.
  for (let next = cut.replace(DANGLING, ""); next !== cut && width(next) >= MIN; next = cut.replace(DANGLING, "")) {
    cut = next;
  }

  return `${cut.replace(/[\s,;:،؛–—(·-]+$/u, "")}…`;
}

/**
 * Japanese text cut at a comma, or where the length ends, with an ellipsis.
 *
 * @param text - The text
 * @returns The cut text
 */
function cutPhrases(text: string): string {
  const room: string[] = [];
  let used = 0;

  for (const char of characters(text)) {
    used += width(char);

    if (used > MAX - 2) {
      break;
    }

    room.push(char);
  }

  const comma = room.lastIndexOf("、");

  return `${(comma >= 0 && width(room.slice(0, comma).join("")) >= MIN ? room.slice(0, comma) : room).join("")}…`;
}

/**
 * A description, and more text for it when it comes out too short: each of `more` is
 * added in turn, until it says enough. A description that already does is left as it is.
 *
 * @param text - The text, one or more sentences
 * @param more - Sentences to add after it, in the order to try them
 * @returns The description
 */
export function describe(text: string, more: string[] = []): string {
  let full = text.trim();
  let out = fit(full);

  for (const extra of more) {
    if (width(out) >= MIN || !extra) {
      continue;
    }

    full = `${full}${/[。！？؟]$/u.test(full) ? "" : " "}${extra}`;
    out = fit(full);
  }

  return out;
}

/**
 * Text cut to whole sentences that fit a description, or, when those would fill too
 * little of it, to whole words (to a phrase, in Japanese) with an ellipsis.
 *
 * @param text - The text, one or more sentences
 * @returns The description
 */
function fit(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();

  if (width(clean) <= MAX) {
    return clean;
  }

  let out = "";

  for (const sentence of clean.split(END)) {
    const joined = out ? `${out}${/[。！？؟]$/u.test(out) ? "" : " "}${sentence}` : sentence;

    if (width(joined) > MAX) {
      break;
    }

    out = joined;
  }

  // Japanese has no spaces to cut at: whole sentences, or else phrases.
  if (/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(clean)) {
    return width(out) >= MIN ? out : cutPhrases(clean);
  }

  // Whole sentences that say too little (a long one comes next) give way to whole
  // words, up to the length, and an ellipsis.
  return width(out) >= FILL ? out : cutWords(clean);
}
