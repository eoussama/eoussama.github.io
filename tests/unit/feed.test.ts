import type { APIContext } from "astro";

import type { Entry } from "../stubs/astro-content";

import rss from "@astrojs/rss";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { feed } from "~/lib/feed";

import { clearCollections, setCollection } from "../stubs/astro-content";



// The feed is what it hands @astrojs/rss: the tests read that, not the XML it writes.
vi.mock("@astrojs/rss", () => ({ default: vi.fn() }));

const RESPONSE = new Response("<rss/>");

/**
 * A request, for the site's address.
 *
 * @param site - The site's address, as Astro's config gives it, if it does
 * @returns The request
 */
function context(site?: string): APIContext {
  return { site: site === undefined ? undefined : new URL(site) } as unknown as APIContext;
}

/**
 * A post's entry, with the defaults its schema fills in.
 *
 * @param id - Its folder and language ("jev/en")
 * @param data - What its front matter says
 * @returns The entry
 */
function post(id: string, data: Record<string, unknown>): Entry {
  return { id, data: { tags: [], projects: [], draft: false, ...data }, body: "A few words." };
}

/**
 * What the feed handed @astrojs/rss, the one time it was called.
 *
 * @returns The feed's options
 */
function handed() {
  expect(rss).toHaveBeenCalledTimes(1);

  return vi.mocked(rss).mock.calls[0]![0];
}

// Oldest first on purpose: the feed runs newest first, and was last built at the newest.
const POSTS = [
  post("rag/en", { title: "RAG", date: new Date("2026-01-10T00:00:00.000Z"), summary: "Retrieval, plainly.", tags: [] }),
  post("jev/en", { title: "Jev", date: new Date("2026-03-03T08:15:00.000Z"), summary: "A small language.", tags: ["Rust", "Compilers"] }),
  post("jev/fr", { title: "Jev, en français", date: new Date("2026-03-03T08:15:00.000Z"), summary: "Un petit langage.", tags: ["Rust", "Compilers"] }),
];

const ENGLISH = "I'm Oussama, a software engineer. I design and build web, desktop and mobile apps, system programs, AI tools, cloud services and open-source tools.";

beforeEach(() => {
  clearCollections();
  vi.mocked(rss).mockReset();
  vi.mocked(rss).mockResolvedValue(RESPONSE);
});

describe("feed", () => {
  it("feeds every post newest first, with the channel at the site's English home page and the feed's own address", async () => {
    setCollection("posts", POSTS);

    await expect(feed(context("https://example.org"), "en")).resolves.toBe(RESPONSE);
    expect(handed()).toStrictEqual({
      title: "Writings by Oussama Essamadi",
      description: ENGLISH,
      site: "https://example.org/",
      xmlns: { atom: "http://www.w3.org/2005/Atom" },
      items: [
        { title: "Jev", description: "A small language.", pubDate: new Date("2026-03-03T08:15:00.000Z"), categories: ["Rust", "Compilers"], link: "/p/posts/jev/" },
        { title: "RAG", description: "Retrieval, plainly.", pubDate: new Date("2026-01-10T00:00:00.000Z"), categories: [], link: "/p/posts/rag/" },
      ],
      customData: "<language>en</language><atom:link href=\"https://example.org/p/rss.xml\" rel=\"self\" type=\"application/rss+xml\"/><lastBuildDate>Tue, 03 Mar 2026 08:15:00 GMT</lastBuildDate>",
    });
  });

  it("falls back on the site's own address, and links a post with no version in the feed's language to its English page", async () => {
    setCollection("posts", POSTS);

    await feed(context(), "fr");

    expect(handed()).toStrictEqual({
      title: "Les écrits d’Oussama Essamadi",
      description: "Je suis Oussama, ingénieur logiciel. Je conçois et crée des applications web, de bureau et mobiles, des programmes système, des outils d’IA, des services cloud et des outils open source.",
      site: "https://ouss.es/p/fr/",
      xmlns: { atom: "http://www.w3.org/2005/Atom" },
      items: [
        { title: "Jev, en français", description: "Un petit langage.", pubDate: new Date("2026-03-03T08:15:00.000Z"), categories: ["Rust", "Compilers"], link: "/p/fr/posts/jev/" },
        { title: "RAG", description: "Retrieval, plainly.", pubDate: new Date("2026-01-10T00:00:00.000Z"), categories: [], link: "/p/posts/rag/" },
      ],
      customData: "<language>fr</language><atom:link href=\"https://ouss.es/p/fr/rss.xml\" rel=\"self\" type=\"application/rss+xml\"/><lastBuildDate>Tue, 03 Mar 2026 08:15:00 GMT</lastBuildDate>",
    });
  });

  it("gives Darija, which has no two-letter code, as the Arabic of Morocco", async () => {
    setCollection("posts", POSTS);

    await feed(context(), "ary");

    const options = handed();

    expect(options.title).toBe("كتابات أسامة الصمدي");
    expect(options.site).toBe("https://ouss.es/p/ary/");
    expect(options.customData).toBe("<language>ar-MA</language><atom:link href=\"https://ouss.es/p/ary/rss.xml\" rel=\"self\" type=\"application/rss+xml\"/><lastBuildDate>Tue, 03 Mar 2026 08:15:00 GMT</lastBuildDate>");
  });

  it("gives Arabic by its own code", async () => {
    setCollection("posts", POSTS);

    await feed(context(), "ar");

    const options = handed();

    expect(options.site).toBe("https://ouss.es/p/ar/");
    expect(options.customData).toBe("<language>ar</language><atom:link href=\"https://ouss.es/p/ar/rss.xml\" rel=\"self\" type=\"application/rss+xml\"/><lastBuildDate>Tue, 03 Mar 2026 08:15:00 GMT</lastBuildDate>");
    expect(options.items).toStrictEqual([
      { title: "Jev", description: "A small language.", pubDate: new Date("2026-03-03T08:15:00.000Z"), categories: ["Rust", "Compilers"], link: "/p/posts/jev/" },
      { title: "RAG", description: "Retrieval, plainly.", pubDate: new Date("2026-01-10T00:00:00.000Z"), categories: [], link: "/p/posts/rag/" },
    ]);
  });

  it("feeds no items, and no build date, when there are no posts", async () => {
    await feed(context("https://ouss.es"), "en");

    expect(handed()).toStrictEqual({
      title: "Writings by Oussama Essamadi",
      description: ENGLISH,
      site: "https://ouss.es/",
      xmlns: { atom: "http://www.w3.org/2005/Atom" },
      items: [],
      customData: "<language>en</language><atom:link href=\"https://ouss.es/p/rss.xml\" rel=\"self\" type=\"application/rss+xml\"/>",
    });
  });
});
