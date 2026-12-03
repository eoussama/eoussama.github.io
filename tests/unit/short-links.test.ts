import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";



const API = "https://api.github.com/repos/eoussama/redirector/contents/src/links.json?ref=main";
const RAW = "https://raw.githubusercontent.com/eoussama/redirector/main/src/links.json";

/** The fields of a link in links.json, which are never links themselves. */
const FIELDS = ["url", "mailto", "subject", "body", "cc", "bcc", "permanent", "expires"];

/** A links.json tree, with every kind of entry it may hold. */
const TREE = {
  "$schema": "./links.schema.json",
  "$defs": { hidden: { url: "https://hidden.example/" } },
  "gh": { url: "https://github.com/eoussama/", permanent: true },
  "github": { url: "https://github.com/eoussama" },
  "mail": { mailto: "Me@Example.com", subject: "Hello" },
  "dx": { "url": "https://github.com/eoussama/dx", "docs": { url: "https://dx.ouss.es/docs/" }, "(old)": { legacy: { url: "https://legacy.example/" } } },
  "(tools)": { "url": "https://tools.example/", "core": { url: "https://github.com/eoussama/core" }, "(more)": { clave: { url: "https://github.com/eoussama/clave" } } },
  "home": { url: "https://ouss.es/" },
  "cv": { url: "https://ouss.es/p/cv/" },
  "v4": { url: "https://ouss.es/v/0.4/" },
  "blog": { url: "https://ouss.es/blog" },
  "www": { url: "https://www.ouss.es/" },
  "plain": { url: "http://ouss.es/" },
  "search": { url: "https://example.com/search?q=1#top" },
  "both": { url: "https://both.example/", mailto: "both@example.com" },
  "odd": { url: 5, mailto: "odd@example.com" },
  "group": { permanent: true, inner: { url: "https://inner.example/" } },
  "fields": Object.fromEntries(FIELDS.map(field => [field, { url: `https://${field}.example/` }])),
  "empty": null,
  "text": "https://text.example/",
  "count": 3,
};

/**
 * One of GitHub's answers.
 *
 * @param body - What it sends, as JSON
 * @param init - Its status
 * @returns The answer
 */
function reply(body: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(body), init);
}

/**
 * Stands in for fetch, with one answer for every request.
 *
 * @param answer - The answer
 * @returns The stand-in
 */
function serve(answer: () => Response | Promise<Response>) {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => answer());

  vi.stubGlobal("fetch", fetch);

  return fetch;
}

/**
 * The module, fresh: getShortLinks() reads the links once.
 *
 * @returns getShortLinks()
 */
async function load() {
  vi.resetModules();

  return (await import("~/lib/short-links")).getShortLinks;
}

/**
 * The short links of a tree, read at a given time.
 *
 * @param tree - The links.json tree
 * @param now - The time of the build
 * @returns How to link to, and show, an address
 */
async function linksOf(tree: unknown, now = "2026-12-03T12:00:00.000Z") {
  vi.spyOn(Date, "now").mockReturnValue(Date.parse(now));
  serve(() => reply(tree));

  return (await load())();
}

/**
 * A promise's outcome, held so that it is never left unhandled while the clock moves.
 *
 * @param promise - The promise
 * @returns What it settled with
 */
function settle<T>(promise: Promise<T>): Promise<{ value?: T; error?: unknown }> {
  return promise.then(value => ({ value }), (error: unknown) => ({ error }));
}

beforeEach(() => {
  vi.stubEnv("DEV", false);
  vi.stubEnv("GITHUB_TOKEN", "");
});

afterEach(() => {
  vi.useRealTimers();
});

describe("getShortLinks", () => {
  it("reads links.json from GitHub's raw file host without a token", async () => {
    const fetch = serve(() => reply({}));

    await (await load())();

    expect(fetch.mock.calls).toStrictEqual([[RAW, { headers: { "Accept": "application/vnd.github.raw+json", "User-Agent": "portfolio-build" } }]]);
  });

  it("reads it through the API with a token", async () => {
    vi.stubEnv("GITHUB_TOKEN", "secret");

    const fetch = serve(() => reply({}));

    await (await load())();

    expect(fetch.mock.calls).toStrictEqual([[API, { headers: { "Accept": "application/vnd.github.raw+json", "User-Agent": "portfolio-build", "Authorization": "Bearer secret" } }]]);
  });

  it("reads the links once", async () => {
    const fetch = serve(() => reply(TREE));
    const getShortLinks = await load();
    const first = getShortLinks();

    expect(getShortLinks()).toBe(first);
    await first;
    expect(getShortLinks()).toBe(first);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("links an address to its short link", async () => {
    const { href } = await linksOf(TREE);

    expect(href("https://github.com/eoussama/dx")).toBe("https://to.ouss.es/dx");
    expect(href("https://example.org/")).toBe("https://example.org/");
  });

  it("matches an address whatever the case of its host and its closing slashes", async () => {
    const { href } = await linksOf(TREE);

    expect(href("https://GitHub.com/eoussama/dx/")).toBe("https://to.ouss.es/dx");
    expect(href("https://github.com/eoussama//")).toBe("https://to.ouss.es/gh");
    expect(href("https://dx.ouss.es/docs")).toBe("https://to.ouss.es/dx/docs");
    expect(href("https://github.com/EOussama/dx")).toBe("https://github.com/EOussama/dx");
  });

  it("matches an address's query and fragment too", async () => {
    const { href } = await linksOf(TREE);

    expect(href("https://example.com/search/?q=1#top")).toBe("https://to.ouss.es/search");
    expect(href("https://example.com/search?q=2#top")).toBe("https://example.com/search?q=2#top");
    expect(href("https://example.com/search?q=1")).toBe("https://example.com/search?q=1");
    expect(href("https://example.com/search#top")).toBe("https://example.com/search#top");
  });

  it("links a mail address, whatever its case", async () => {
    const { href } = await linksOf(TREE);

    expect(href("mailto:me@example.com")).toBe("https://to.ouss.es/mail");
    expect(href("mailto:ME@EXAMPLE.COM")).toBe("https://to.ouss.es/mail");
    expect(href("mailto:you@example.com")).toBe("mailto:you@example.com");
  });

  it("takes a link's address over its mail address", async () => {
    const { href } = await linksOf(TREE);

    expect(href("https://both.example")).toBe("https://to.ouss.es/both");
    expect(href("mailto:both@example.com")).toBe("mailto:both@example.com");
    expect(href("mailto:odd@example.com")).toBe("https://to.ouss.es/odd");
  });

  it("keeps the first of two links to the same address", async () => {
    const { href } = await linksOf(TREE);

    expect(href("https://github.com/eoussama")).toBe("https://to.ouss.es/gh");
  });

  it("names a child after its parent, and a group's children as if it weren't there", async () => {
    const { href } = await linksOf(TREE);

    expect(href("https://dx.ouss.es/docs/")).toBe("https://to.ouss.es/dx/docs");
    expect(href("https://legacy.example/")).toBe("https://to.ouss.es/dx/legacy");
    expect(href("https://github.com/eoussama/core")).toBe("https://to.ouss.es/core");
    expect(href("https://github.com/eoussama/clave")).toBe("https://to.ouss.es/clave");
    expect(href("https://inner.example/")).toBe("https://to.ouss.es/group/inner");
  });

  it("never links to a group's own address", async () => {
    const { href } = await linksOf(TREE);

    expect(href("https://tools.example/")).toBe("https://tools.example/");
  });

  it("reads no link inside a link's fields, or under a key that starts with $", async () => {
    const { href } = await linksOf(TREE);

    for (const field of FIELDS) {
      expect(href(`https://${field}.example/`)).toBe(`https://${field}.example/`);
    }

    expect(href("https://hidden.example/")).toBe("https://hidden.example/");
    expect(href("https://text.example/")).toBe("https://text.example/");
  });

  it("leaves the site's own pages linked as they are", async () => {
    const { href } = await linksOf(TREE);

    expect(href("https://ouss.es/")).toBe("https://ouss.es/");
    expect(href("https://ouss.es/p/cv/")).toBe("https://ouss.es/p/cv/");
    expect(href("https://ouss.es/v/0.4/")).toBe("https://ouss.es/v/0.4/");
  });

  it("links any other page at ouss.es, or at another host or scheme", async () => {
    const { href } = await linksOf(TREE);

    expect(href("https://ouss.es/blog")).toBe("https://to.ouss.es/blog");
    expect(href("https://www.ouss.es/")).toBe("https://to.ouss.es/www");
    expect(href("http://ouss.es/")).toBe("https://to.ouss.es/plain");
  });

  it("links an address that isn't a whole one as it is, and takes no short link to one", async () => {
    const { href, text } = await linksOf({ ...TREE, near: { url: "/p/cv/" }, broken: { url: "https://exa mple.com" } });

    expect(href("/p/cv/")).toBe("/p/cv/");
    expect(href("notes")).toBe("notes");
    expect(href("https://exa mple.com")).toBe("https://exa mple.com");
    expect(text("/p/cv/")).toBe("/p/cv");
  });

  it("shows an address as its short link, without its scheme", async () => {
    const { text } = await linksOf(TREE);

    expect(text("https://github.com/eoussama/dx")).toBe("to.ouss.es/dx");
    expect(text("mailto:me@example.com")).toBe("to.ouss.es/mail");
  });

  it("shows an address with no short link without its scheme, \"www.\" or closing slash", async () => {
    const { text } = await linksOf(TREE);

    expect(text("https://www.example.org/a/")).toBe("example.org/a");
    expect(text("HTTP://WWW.Example.org/")).toBe("Example.org");
    expect(text("mailto:you@example.com")).toBe("you@example.com");
    expect(text("https://example.org/a//")).toBe("example.org/a/");
    expect(text("https://example.org/www.a/")).toBe("example.org/www.a");
  });

  it("keeps a link working through the last day it is set to expire on, in UTC", async () => {
    const tree = { today: { url: "https://today.example/", expires: "2026-12-03" }, yesterday: { url: "https://yesterday.example/", expires: "2026-12-02" } };

    const { href } = await linksOf(tree, "2026-12-03T23:59:59.999Z");

    expect(href("https://today.example/")).toBe("https://to.ouss.es/today");
    expect(href("https://yesterday.example/")).toBe("https://yesterday.example/");

    const after = await linksOf(tree, "2026-12-04T00:00:00.000Z");

    expect(after.href("https://today.example/")).toBe("https://today.example/");
  });

  it("keeps a link working until the moment it is set to expire at", async () => {
    const tree = { soon: { url: "https://soon.example/", expires: "2026-12-03T12:00:00.000Z" } };

    expect((await linksOf(tree, "2026-12-03T12:00:00.000Z")).href("https://soon.example/")).toBe("https://to.ouss.es/soon");
    expect((await linksOf(tree, "2026-12-03T12:00:00.001Z")).href("https://soon.example/")).toBe("https://soon.example/");
    expect((await linksOf(tree, "2026-12-03T00:00:00.000Z")).href("https://soon.example/")).toBe("https://to.ouss.es/soon");
  });

  it("reads an expiry that isn't a date as none", async () => {
    const { href } = await linksOf({ number: { url: "https://number.example/", expires: 1 }, blank: { url: "https://blank.example/", expires: "" } });

    expect(href("https://number.example/")).toBe("https://to.ouss.es/number");
    expect(href("https://blank.example/")).toBe("https://to.ouss.es/blank");
  });

  it("gives an address whose first link expired to the next one", async () => {
    const { href } = await linksOf({ old: { url: "https://moved.example/", expires: "2020-01-01" }, new: { url: "https://moved.example/" } });

    expect(href("https://moved.example/")).toBe("https://to.ouss.es/new");
  });

  it("stops the build when links.json isn't a tree of links", async () => {
    for (const tree of [null, [], "links", 5]) {
      const fetch = serve(() => reply(tree));
      const outcome = await settle((await load())());

      expect(outcome).toStrictEqual({ error: new Error("[short-links] The redirector's links.json is not a tree of links. The build stops rather than link through outdated short links.") });
      expect(fetch).toHaveBeenCalledTimes(1);
    }
  });

  it("stops the build after three tries, 600 ms apart, when GitHub keeps refusing", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    const fetch = serve(() => reply({ message: "API rate limit exceeded" }, { status: 429 }));
    const outcome = settle((await load())());

    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(599);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(599);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(3);
    await vi.runAllTimersAsync();

    expect(fetch).toHaveBeenCalledTimes(3);
    expect(await outcome).toStrictEqual({ error: new Error("[short-links] GitHub answered 429 for the redirector's links.json. The build stops rather than link through outdated short links.") });
  });

  it("tries again after a failure, and goes on once GitHub answers", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    let tries = 0;
    const fetch = serve(() => ++tries === 1 ? reply({}, { status: 503 }) : reply(TREE));
    const outcome = settle((await load())());

    await vi.advanceTimersByTimeAsync(600);

    expect((await outcome).value!.href("https://github.com/eoussama/dx")).toBe("https://to.ouss.es/dx");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("stops the build when GitHub takes over 8 seconds to answer, three times", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    const fetch = serve(() => new Promise<Response>(() => {}));
    let settled = false;
    const outcome = settle((await load())()).finally(() => {
      settled = true;
    });

    await vi.advanceTimersByTimeAsync(7999);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(599);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(8600);
    expect(fetch).toHaveBeenCalledTimes(3);
    await vi.advanceTimersByTimeAsync(7999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(settled).toBe(true);
    expect((await outcome).error).toStrictEqual(new Error("[short-links] Operation timed out after 8000ms. The build stops rather than link through outdated short links."));
  });

  it("links to the full addresses while writing when GitHub can't be reached, and says so", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.stubEnv("DEV", true);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetch = serve(() => Promise.reject(new TypeError("fetch failed")));
    const outcome = settle((await load())());

    await vi.runAllTimersAsync();

    const { value } = await outcome;

    expect(fetch).toHaveBeenCalledTimes(3);
    expect(warn.mock.calls).toEqual([["[short-links] fetch failed; linking to the full addresses."]]);
    expect(value!.href("https://github.com/eoussama/dx")).toBe("https://github.com/eoussama/dx");
    expect(value!.text("https://www.github.com/eoussama/dx/")).toBe("github.com/eoussama/dx");
  });

  it("links through the short links while writing when GitHub answers, saying nothing", async () => {
    vi.stubEnv("DEV", true);

    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { href } = await linksOf(TREE);

    expect(href("https://github.com/eoussama/dx")).toBe("https://to.ouss.es/dx");
    expect(warn).not.toHaveBeenCalled();
  });
});
