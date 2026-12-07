import process from "node:process";

import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

import { canonicalLang } from "./src/lib/canonical";
import { CODE_THEMES } from "./src/lib/code-themes";
import csp from "./src/lib/csp";
import proseCharts from "./src/lib/prose-charts";
import proseCode from "./src/lib/prose-code";
import proseLinks from "./src/lib/prose-links";
import proseMath from "./src/lib/prose-math";



/**
 * The site is built twice from the same commit: once for the root of ouss.es and once
 * for its place in the version archive, /v/0.5/. BASE_PATH picks which.
 */
const base = process.env.BASE_PATH ?? "/";

/**
 * The dev and preview servers answer an address without its trailing slash with a
 * bare 404 of their own, where GitHub Pages would show the site's. There, any address
 * goes, so a missing page gets the real 404 too. The build keeps the slashes.
 */
const building = process.argv.includes("build");

const site = "https://ouss.es";

/** The languages with pages under /p/<code>/; English's are at /p/ and the root. */
const PREFIXED = new Set(["ar", "ary", "fr", "es", "it", "ja"]);

/** The random page's address in each language (src/components/RandomPage.astro), and no other page's. */
const RANDOM = new RegExp(`^/p/(?:(?:${[...PREFIXED].join("|")})/)?random/$`);

/**
 * Whether a page belongs in the sitemap: not a 404, which is not meant to be found, nor
 * the random page, which only sends the visitor on (src/components/RandomPage.astro), nor
 * a list's parts, which its scripts fetch (src/components/ListPart.astro), nor a page
 * that names another as its original (src/lib/canonical.ts).
 *
 * @param page - The page's full address
 * @returns True to list it
 */
function listed(page: string): boolean {
  if (/\/404\/?$/.test(page) || RANDOM.test(new URL(page).pathname.replace(/^\/v\/[^/]+/, "")) || /\/(?:projects|posts)\/parts\/[^/]+\/$/.test(page)) {
    return false;
  }

  const parts = new URL(page).pathname.replace(/^\/(?:p\/)?/, "").split("/");
  const lang = PREFIXED.has(parts[0]!) ? parts.shift()! : "en";

  return canonicalLang(parts.join("/"), lang) === lang;
}

/**
 * Fontsource lists a WOFF copy beside each WOFF2 font, for browsers that no longer
 * exist. Japanese has 120 slices a weight: the copies double its stylesheets, which
 * hold up the page, and add hundreds of files to the site that nothing downloads.
 */
const woff2Only = {
  name: "woff2-only",
  enforce: "pre" as const,
  transform(code: string, id: string) {
    return /@fontsource\/.+\.css/.test(id) ? code.replace(/,\s*url\([^)]+\.woff\)\s*format\(["']woff["']\)/g, "") : undefined;
  },
};

export default defineConfig({
  site,
  base,
  trailingSlash: building ? "always" : "ignore",
  build: {
    format: "directory",
    assets: "_assets",
    // Every page's styles ride in its HTML: one round trip less before the first paint.
    inlineStylesheets: "always",
  },
  devToolbar: {
    enabled: false,
  },
  // The posts were once at /p/blog/: each old address leads to its new one, for the
  // links and search results that still have it. Built as pages that send visitors on
  // and name the new address as the page's own, which search engines take as a move.
  // Only at the root: Astro puts the base before where they are but not where they
  // lead, so in an archived version they would lead out of it, to the live site. And
  // no archived version has old addresses to keep: those before the move have no
  // /p/blog/ to redirect, and those after it never had one.
  redirects: base === "/"
    ? {
        "/p/blog": "/p/posts",
        "/p/blog/[slug]": "/p/posts/[slug]",
        "/p/[lang]/blog": "/p/[lang]/posts",
        "/p/[lang]/blog/[slug]": "/p/[lang]/posts/[slug]",
      }
    : {},
  integrations: [
    // Every page meant to be found: not the 404s, the lists' parts, nor the English-only pages in other languages.
    sitemap({ filter: listed }),
    // Links out of a post get the site's arrow and new tab; its headings link to themselves.
    proseLinks(site),
    // A post's math, in TeX between double dollars, becomes MathML.
    proseMath(),
    // A post's ```chart blocks of data become charts.
    proseCharts(),
    // Pawn gets its own colors, and a post's code blocks a tag with their language, which copies the code.
    proseCode(),
    // What the pages may run and load, written into each once they are built.
    csp(),
  ],
  vite: {
    plugins: [woff2Only],
  },
  markdown: {
    shikiConfig: {
      // Catppuccin, adjusted to AA contrast; the page picks a mode with CSS.
      themes: CODE_THEMES,
      defaultColor: false,
      // No wrapping of Shiki's own, written on each block: the stylesheet wraps the code,
      // and the blocks' options unwrap it (global.css, scripts/code.ts).
      wrap: null,
    },
  },
});
