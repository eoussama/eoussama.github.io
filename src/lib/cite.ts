/*
 * A post's citations, in the formats readers most often need, built with the site so a
 * page only copies them (scripts/quote.ts). They follow English conventions on every
 * page, as the posts are written in English, and cite the post's page rather than the
 * passage selected, as citations do.
 *
 * - APA 7: a blog post, its blog's name left out as it is the author's.
 * - MLA 9: the post in quotation marks, the site in italics, the address without its scheme.
 * - Chicago 17, notes-bibliography: the site in italics followed by "(blog)".
 * - BibTeX: a @misc entry, its title braced to keep its case.
 *
 * Each comes as plain text, and as HTML for the formats with italics, so a document it
 * is pasted into keeps them (MLA's and Chicago's: none for APA, which has none, nor for
 * BibTeX, which is pasted as code).
 */

import { PROFILE } from "~/data/profile";
import { ui } from "~/i18n/ui";



/** A citation format. */
type CiteFormat = "apa" | "mla" | "chicago" | "bibtex";

/** A citation, by format: its name, and its text and HTML. */
export type Citation = {
  format: CiteFormat;
  name: string;
  text: string;
  html: string;
};

/** A post, as it is cited. */
type Work = {
  title: string;
  date: Date;
  /** Its address in full. */
  url: string;
  /** Its slug, for a BibTeX key. */
  slug: string;
};

/** A run of a citation's text, set in italics or not. */
type Run = string | { i: string };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** MLA's abbreviations: May, June and July in full, September as Sept. */
const MLA_MONTHS = ["Jan.", "Feb.", "Mar.", "Apr.", "May", "June", "July", "Aug.", "Sept.", "Oct.", "Nov.", "Dec."];

/**
 * A title ended as a sentence is: with a period, unless it ends in its own mark.
 *
 * @param title - The title
 * @returns It, ended
 */
function ended(title: string): string {
  return /[.?!]$/.test(title) ? title : `${title}.`;
}

/**
 * A title in double quotation marks, its own double marks made single.
 *
 * @param title - The title, already ended
 * @returns It, quoted
 */
function quoted(title: string): string {
  return `“${title.replace(/“/g, "‘").replace(/”/g, "’")}”`;
}

/**
 * Text for HTML.
 *
 * @param text - The text
 * @returns It, escaped
 */
function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Text for a BibTeX field, its TeX specials escaped.
 *
 * @param text - The text
 * @returns It, escaped
 */
function escapeTex(text: string): string {
  return text.replace(/[\\{}&%$#_~^]/g, (char) => {
    const named: Record<string, string> = { "\\": "\\textbackslash{}", "~": "\\textasciitilde{}", "^": "\\textasciicircum{}" };

    return named[char] ?? `\\${char}`;
  });
}

/**
 * A citation from its runs.
 *
 * @param format - Its format
 * @param name - Its format's name
 * @param runs - Its text, in runs
 * @returns The citation, its HTML left empty where nothing is in italics
 */
function citation(format: CiteFormat, name: string, runs: Run[]): Citation {
  return {
    format,
    name,
    text: runs.map(run => (typeof run === "string" ? run : run.i)).join(""),
    html: runs.some(run => typeof run !== "string")
      ? runs.map(run => (typeof run === "string" ? escapeHtml(run) : `<i>${escapeHtml(run.i)}</i>`)).join("")
      : "",
  };
}

/**
 * A post's citations.
 *
 * @param work - The post
 * @returns Its citations, in APA, MLA, Chicago and BibTeX
 */
export function cite(work: Work): Citation[] {
  const { given, family } = PROFILE.name;
  const year = work.date.getUTCFullYear();
  const month = work.date.getUTCMonth();
  const day = work.date.getUTCDate();
  const title = ended(work.title);
  const bare = work.url.replace(/^https?:\/\//, "");
  // MLA and Chicago open alike: the author, the post in quotation marks, the site's name.
  const lead: Run[] = [`${family}, ${given}. ${quoted(title)} `, { i: ui("en").name }];
  const bibtex = [
    `@misc{${family.toLowerCase()}${year}:${work.slug},`,
    `  author = {${family}, ${given}},`,
    `  title = {{${escapeTex(work.title)}}},`,
    `  year = {${year}},`,
    `  month = ${MONTHS[month]!.slice(0, 3).toLowerCase()},`,
    `  howpublished = {\\url{${work.url}}},`,
    `  note = {Blog post},`,
    `}`,
  ].join("\n");

  return [
    citation("apa", "APA", [`${family}, ${given[0]}. (${year}, ${MONTHS[month]} ${day}). ${title} ${work.url}`]),
    citation("mla", "MLA", [...lead, `, ${day} ${MLA_MONTHS[month]} ${year}, ${bare}.`]),
    citation("chicago", "Chicago", [...lead, ` (blog), ${MONTHS[month]} ${day}, ${year}. ${work.url}.`]),
    { format: "bibtex", name: "BibTeX", text: bibtex, html: "" },
  ];
}
