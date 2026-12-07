/*
 * What the site never prerenders or fetches ahead of a click: a link whose page opens
 * over this one (a list's drawer), a page picked at random (it would pick one nobody
 * asked for), a new tab, a download, and a file. The speculation rules say so in each
 * page's head (Base.astro), and the prefetch for the browsers without them (prefetch.ts).
 */

/** The links not to follow ahead, by what they are. */
export const NOT_AHEAD = "[data-drawer], [data-random], [target=_blank], [download]";

/** The files not to follow ahead, by how their addresses end: a post's comic's too (comic.ts). */
export const FILE_TYPES = ["pdf", "xml", "txt", "svg", "jpg", "png"];

/**
 * The Network Information API, where the browser has it (not in TypeScript's DOM types);
 * none while the site is built, which reads this file for the lists above.
 */
const connection = (globalThis.navigator as (Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }) | undefined)?.connection;

/**
 * Whether the visitor asked to save data, or is on a 2G connection, where what is
 * fetched ahead and never opened costs more than having it sooner saves.
 */
export const thrifty = !!connection?.saveData || /2g/.test(connection?.effectiveType ?? "");
