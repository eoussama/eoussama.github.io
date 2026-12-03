import type { Entry } from "../stubs/astro-content";

import type { Post } from "~/lib/posts";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { postPath, readingTime } from "~/lib/posts";



/**
 * A post's entry, as the posts collection holds it.
 *
 * @param id - Its id, "<post>/<language>"
 * @param data - What it says of itself, beyond the defaults
 * @param body - Its Markdown
 * @returns The entry
 */
function post(id: string, data: Record<string, unknown> = {}, body = ""): Entry {
  return { id, data: { title: id, date: new Date("2026-01-01T00:00:00Z"), summary: `About ${id}.`, tags: [], projects: [], draft: false, ...data }, body };
}

/**
 * A text of distinct words.
 *
 * @param count - How many
 * @returns The words, one space apart
 */
function words(count: number): string {
  return Array.from({ length: count }, (_, i) => `word${i}`).join(" ");
}

/**
 * The same character, again and again.
 *
 * @param character - The character
 * @param count - How many times
 * @param between - What separates them
 * @returns The text
 */
function times(character: string, count: number, between = ""): string {
  return Array.from<string>({ length: count }).fill(character).join(between);
}

/**
 * What a list of posts holds, in order: each one's slug, language, entry and minutes.
 *
 * @param posts - The posts
 * @returns One row a post
 */
function rows(posts: Post[]): [string, string, string, number][] {
  return posts.map(p => [p.slug, p.lang, p.entry.id, p.minutes]);
}

// A build reads each language's posts once, and keeps them: each test starts from a
// fresh module, and a fresh, empty stand-in for the collections it reads.
let lib: typeof import("~/lib/posts");
let stub: typeof import("../stubs/astro-content");

beforeEach(async () => {
  vi.resetModules();
  stub = await import("../stubs/astro-content");
  lib = await import("~/lib/posts");
});

describe("readingTime", () => {
  it("takes at least a minute, even with no text at all", () => {
    expect(readingTime()).toBe(1);
    expect(readingTime("")).toBe(1);
    expect(readingTime("   \n\t ")).toBe(1);
    expect(readingTime(words(10))).toBe(1);
  });

  it("reads 200 words a minute, to the nearest minute", () => {
    expect(readingTime(words(200))).toBe(1);
    expect(readingTime(words(299))).toBe(1);
    expect(readingTime(words(300))).toBe(2);
    expect(readingTime(words(500))).toBe(3);
    expect(readingTime(words(1000))).toBe(5);
  });

  it("counts words between any run of spaces and line breaks", () => {
    expect(readingTime(`  ${words(149)}\n\n\t${words(150)}  `)).toBe(1);
    expect(readingTime(`  ${words(150)}\n\n\t${words(150)}  `)).toBe(2);
  });

  it("reads 400 Japanese characters a minute, one by one rather than as words", () => {
    expect(readingTime(times("日", 1200))).toBe(3);
    expect(readingTime(times("日", 800, " "))).toBe(2);
  });

  it("counts hiragana, katakana and kanji alike", () => {
    expect(readingTime(times("あ", 1200))).toBe(3);
    expect(readingTime(times("カ", 1200))).toBe(3);
    expect(readingTime(times("語", 1200))).toBe(3);
  });

  it("splits words a Japanese character comes between", () => {
    expect(readingTime(times("a語b", 150, " "))).toBe(2);
  });

  it("adds the words and the Japanese characters up", () => {
    expect(readingTime(`${words(300)} ${times("語", 200)}`)).toBe(2);
    expect(readingTime(`${words(100)} ${times("語", 1000)}`)).toBe(3);
  });

  it("leaves a chart's data out", () => {
    expect(readingTime(`\`\`\`chart\n${words(1000)}\n\`\`\`\n${words(200)}`)).toBe(1);
  });

  it("leaves every chart out, but keeps the text between them", () => {
    expect(readingTime(`\`\`\`chart\n${words(400)}\n\`\`\`\n${words(400)}\n\`\`\`chart\n${words(400)}\n\`\`\``)).toBe(2);
  });

  it("ends a chart only at a fence on a line of its own", () => {
    expect(readingTime(`\`\`\`chart\n${words(400)}\n\`\`\`note\n${words(400)}\n\`\`\`\n${words(200)}`)).toBe(1);
    expect(readingTime(`\`\`\`chart\n${words(400)} \`\`\`\n${words(400)}\n\`\`\`\n${words(200)}`)).toBe(1);
  });

  it("leaves nothing of a chart behind", () => {
    expect(readingTime(`${words(299)}\n\`\`\`chart\n${words(10)}\n\`\`\``)).toBe(1);
  });

  it("leaves a chart out whatever its lines end with", () => {
    expect(readingTime(`\`\`\`chart\r\n${words(1000)}\r\n\`\`\`\r\n${words(200)}`)).toBe(1);
    expect(readingTime(`\`\`\`chart\r${words(1000)}\r\`\`\`\r${words(200)}`)).toBe(1);
  });

  it("leaves a chart out however it is fenced, and closes it only with its own fence", () => {
    expect(readingTime(`~~~chart\n${words(1000)}\n~~~\n${words(200)}`)).toBe(1);
    expect(readingTime(`\`\`\`\`chart\n${words(400)}\n\`\`\`\n${words(400)}\n\`\`\`\`  \n${words(200)}`)).toBe(1);
    expect(readingTime(`\`\`\`chart title\n${words(1000)}\n\`\`\`\n${words(200)}`)).toBe(1);
    expect(readingTime(`\`\`\`charts\n${words(400)}\n\`\`\`\n${words(200)}`)).toBe(3);
  });

  it("reads a chart that doesn't start its line, and other code, as text", () => {
    expect(readingTime(`${words(10)} \`\`\`chart\n${words(390)}\n\`\`\``)).toBe(2);
    expect(readingTime(`\`\`\`js\n${words(400)}\n\`\`\``)).toBe(2);
  });
});

describe("getPosts", () => {
  beforeEach(() => {
    stub.setCollection("posts", [
      post("older/en", { date: new Date("2025-01-01T00:00:00Z") }, words(600)),
      post("hello/fr", { date: new Date("2026-03-01T00:00:00Z") }, words(200)),
      post("newest/en", { date: new Date("2026-06-01T00:00:00Z") }, words(1000)),
      post("hello/en", { date: new Date("2026-03-01T00:00:00Z") }, words(400)),
      post("french-only/fr", { date: new Date("2026-02-01T00:00:00Z") }, words(800)),
      post("draft/en", { date: new Date("2026-12-01T00:00:00Z"), draft: true }, words(1200)),
    ]);
  });

  it("gives every post once, newest first, in the page's language where it was written in it", async () => {
    vi.stubEnv("DEV", false);

    expect(rows(await lib.getPosts("fr"))).toEqual([
      ["newest", "en", "newest/en", 5],
      ["hello", "fr", "hello/fr", 1],
      ["french-only", "fr", "french-only/fr", 4],
      ["older", "en", "older/en", 3],
    ]);
  });

  it("falls back on English, and leaves out a post written in neither", async () => {
    vi.stubEnv("DEV", false);

    expect(rows(await lib.getPosts("ja"))).toEqual([
      ["newest", "en", "newest/en", 5],
      ["hello", "en", "hello/en", 2],
      ["older", "en", "older/en", 3],
    ]);
  });

  it("hands back each post's own entry", async () => {
    vi.stubEnv("DEV", false);

    const [, hello] = await lib.getPosts("en");

    expect(hello!.entry.data.title).toBe("hello/en");
    expect(hello!.entry.body).toBe(words(400));
  });

  it("shows drafts in development", async () => {
    vi.stubEnv("DEV", true);

    expect(rows(await lib.getPosts("en")).map(([slug]) => slug)).toEqual(["draft", "newest", "hello", "older"]);
  });

  it("leaves drafts out of the built site", async () => {
    vi.stubEnv("DEV", false);

    expect(rows(await lib.getPosts("en")).map(([slug]) => slug)).toEqual(["newest", "hello", "older"]);
  });

  it("reads the posts collection", async () => {
    vi.stubEnv("DEV", false);
    await lib.getPosts("en");

    expect(stub.getCollection).toHaveBeenCalledTimes(1);
    expect(stub.getCollection.mock.calls[0]![0]).toBe("posts");
  });

  it("reads each language's posts once a build, and anew each time while writing", async () => {
    vi.stubEnv("DEV", false);

    const first = lib.getPosts("en");

    expect(lib.getPosts("en")).toBe(first);
    expect(lib.getPosts("fr")).not.toBe(first);
    await first;
    expect(stub.getCollection).toHaveBeenCalledTimes(2);

    vi.stubEnv("DEV", true);

    expect(lib.getPosts("en")).not.toBe(lib.getPosts("en"));
  });

  it("gives no posts when there are none", async () => {
    stub.setCollection("posts", []);

    expect(await lib.getPosts("en")).toEqual([]);
  });
});

describe("postsAbout", () => {
  it("gives the posts that list a project, newest first", async () => {
    vi.stubEnv("DEV", false);
    stub.setCollection("posts", [
      post("core/en", { date: new Date("2026-02-01T00:00:00Z"), projects: ["core"] }),
      post("lint/en", { date: new Date("2026-01-01T00:00:00Z"), projects: ["dx", "core"] }),
      post("none/en", { date: new Date("2026-05-01T00:00:00Z") }),
      post("config/en", { date: new Date("2026-04-01T00:00:00Z"), projects: ["dx"] }),
      post("config/ja", { date: new Date("2026-04-01T00:00:00Z"), projects: ["dx"] }),
    ]);

    expect(rows(await lib.postsAbout("dx", "ja")).map(([slug, lang]) => [slug, lang])).toEqual([["config", "ja"], ["lint", "en"]]);
    expect(rows(await lib.postsAbout("core", "en")).map(([slug]) => slug)).toEqual(["core", "lint"]);
    expect(await lib.postsAbout("circus", "en")).toEqual([]);
  });

  it("goes by the English version's list too, where a translation doesn't repeat it", async () => {
    vi.stubEnv("DEV", false);
    stub.setCollection("posts", [
      post("about/en", { date: new Date("2026-02-01T00:00:00Z"), projects: ["dx"] }),
      post("about/fr", { date: new Date("2026-02-01T00:00:00Z") }),
      post("own/fr", { date: new Date("2026-01-01T00:00:00Z"), projects: ["dx"] }),
      post("other/en", { date: new Date("2026-03-01T00:00:00Z"), projects: ["core"] }),
      post("other/fr", { date: new Date("2026-03-01T00:00:00Z"), projects: ["core"] }),
    ]);

    expect(rows(await lib.postsAbout("dx", "fr")).map(([slug, lang]) => [slug, lang])).toEqual([["about", "fr"], ["own", "fr"]]);
    expect(rows(await lib.postsAbout("dx", "en")).map(([slug]) => slug)).toEqual(["about"]);
  });
});

describe("postPath", () => {
  it("puts a post under posts/, by its slug", async () => {
    stub.setCollection("posts", [post("hello-world/fr")]);

    const [hello] = await lib.getPosts("fr");

    expect(postPath(hello!)).toBe("posts/hello-world/");
  });
});
