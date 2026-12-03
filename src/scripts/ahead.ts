/*
 * What the site never prerenders or fetches ahead of a click: a link whose page opens
 * over this one (a list's drawer), a page picked at random (it would pick one nobody
 * asked for), a new tab, a download, and a file. The speculation rules say so in each
 * page's head (Base.astro), and the prefetch for the browsers without them (prefetch.ts).
 */

/** The links not to follow ahead, by what they are. */
export const NOT_AHEAD = "[data-drawer], [data-random], [target=_blank], [download]";

/** The files not to follow ahead, by how their addresses end. */
export const FILE_TYPES = ["pdf", "xml", "txt", "svg", "jpg"];
