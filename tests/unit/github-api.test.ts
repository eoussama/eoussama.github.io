import type { RepoStats } from "~/lib/github-api";

import { TimeoutError } from "@eoussama/core";
import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchRepo, repoSlug } from "~/lib/github-api";



type Answer = () => Response | Promise<Response>;

/** Where the API answers for the repository the tests ask about. */
const API = "https://api.github.com/repos/eoussama/dx";

/** How GitHub points from the first page of a history to the others, one commit a page. */
const LINK = "<https://api.github.com/repositories/123/commits?per_page=1&page=2>; rel=\"next\", <https://api.github.com/repositories/123/commits?per_page=1&page=37>; rel=\"last\"";

/** What GitHub says of the repository, in full. */
const DETAILS: RepoStats = {
  stars: 12,
  forks: 3,
  language: "TypeScript",
  created: "2021-05-04T10:00:00Z",
  pushed: "2026-11-30T19:04:05Z",
  description: "One ESLint config.",
  homepage: "https://dx.ouss.es",
  archived: true,
  started: "2021-05-04T10:00:01Z",
  tag: { name: "v1.10.0", date: "2026-10-01T08:00:00Z" },
};

/**
 * One of GitHub's answers.
 *
 * @param body - What it sends, as JSON
 * @param init - Its status and headers
 * @returns The answer
 */
function reply(body: unknown, init?: ResponseInit): Response {
  return new Response(JSON.stringify(body), init);
}

/**
 * What GitHub answers for each of the repository's addresses, after its own path.
 *
 * @param answers - The answers that differ from a repository with everything
 * @returns The answers
 */
function routes(answers: Record<string, Answer> = {}): Record<string, Answer> {
  return {
    "": () => reply({ stargazers_count: 12, forks_count: 3, language: "TypeScript", created_at: "2021-05-04T10:00:00Z", pushed_at: "2026-11-30T19:04:05Z", description: "One ESLint config.", homepage: "https://dx.ouss.es", archived: true }),
    "/commits?per_page=1": () => reply([{ commit: { author: { date: "2026-11-30T19:00:00Z" } } }], { headers: { link: LINK } }),
    "/commits?per_page=1&page=37": () => reply([{ commit: { author: { date: "2021-05-04T10:00:01Z" } } }]),
    "/tags?per_page=100": () => reply([{ name: "v1.9.2", commit: { sha: "a1" } }, { name: "v1.10.0", commit: { sha: "b2" } }, { name: "v1.10.0-rc.1", commit: { sha: "c3" } }]),
    "/commits/b2": () => reply({ commit: { committer: { date: "2026-10-01T08:00:00Z" } } }),
    ...answers,
  };
}

/**
 * Stands in for fetch, answering for the repository only.
 *
 * @param answers - What it answers, by path
 * @returns The stand-in
 */
function serve(answers: Record<string, Answer>) {
  const fetch = vi.fn(async (url: string, _init: RequestInit) => {
    const answer = url.startsWith(API) ? answers[url.slice(API.length)] : undefined;

    if (!answer) {
      throw new Error(`Nothing answers ${url}`);
    }

    return answer();
  });

  vi.stubGlobal("fetch", fetch);

  return fetch;
}

/**
 * The paths fetch was asked for, in order as text.
 *
 * @param fetch - The stand-in
 * @returns The paths, after the repository's own
 */
function paths(fetch: ReturnType<typeof serve>): string[] {
  return fetch.mock.calls.map(([url]) => url.slice(API.length)).sort();
}

/**
 * How many times fetch was asked for a path.
 *
 * @param fetch - The stand-in
 * @param path - The path, after the repository's own
 * @returns The count
 */
function count(fetch: ReturnType<typeof serve>, path: string): number {
  return fetch.mock.calls.filter(([url]) => url === `${API}${path}`).length;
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

/**
 * The latest of a repository's tags, as fetchRepo() picks it.
 *
 * @param names - The tags, in the order GitHub lists them
 * @returns The one it picks
 */
async function latest(names: string[]): Promise<string | undefined> {
  serve(routes({
    "/tags?per_page=100": () => reply(names.map(name => ({ name, commit: { sha: name } }))),
    ...Object.fromEntries(names.map(name => [`/commits/${name}`, () => reply({ commit: { committer: { date: "2026-01-01T00:00:00Z" } } })])),
  }));

  return (await fetchRepo("eoussama/dx")).tag?.name;
}

afterEach(() => {
  vi.useRealTimers();
});

describe("repoSlug", () => {
  it("reads a repository's owner and name from its address, in lower case", () => {
    expect(repoSlug("https://github.com/EOussama/DX")).toBe("eoussama/dx");
  });

  it("drops the slashes around it", () => {
    expect(repoSlug("https://github.com/eoussama/dx/")).toBe("eoussama/dx");
    expect(repoSlug("https://github.com//eoussama/dx//")).toBe("eoussama/dx");
  });

  it("reads the path alone", () => {
    expect(repoSlug("https://github.com/eoussama/dx?tab=readme#install")).toBe("eoussama/dx");
  });
});

describe("fetchRepo", () => {
  it("reads what GitHub says of a repository, when it began and its latest tag", async () => {
    const fetch = serve(routes());

    expect(await fetchRepo("eoussama/dx", "secret")).toStrictEqual(DETAILS);
    expect(paths(fetch)).toEqual(["", "/commits/b2", "/commits?per_page=1", "/commits?per_page=1&page=37", "/tags?per_page=100"]);

    for (const [, init] of fetch.mock.calls) {
      expect(init).toStrictEqual({ headers: { "Accept": "application/vnd.github+json", "User-Agent": "portfolio-build", "Authorization": "Bearer secret" } });
    }
  });

  it("asks without a token when it has none", async () => {
    const fetch = serve(routes());

    await fetchRepo("eoussama/dx");
    await fetchRepo("eoussama/dx", "");

    expect(fetch).toHaveBeenCalledTimes(10);

    for (const [, init] of fetch.mock.calls) {
      expect(init).toStrictEqual({ headers: { "Accept": "application/vnd.github+json", "User-Agent": "portfolio-build" } });
    }
  });

  it("fills in what GitHub leaves out", async () => {
    serve(routes({ "": () => reply({ homepage: "" }) }));

    expect(await fetchRepo("eoussama/dx")).toStrictEqual({
      ...DETAILS,
      stars: 0,
      forks: 0,
      language: null,
      created: "",
      pushed: "",
      description: null,
      homepage: null,
      archived: false,
    });
  });

  it("reads the first commit off the only page of the history when there is one", async () => {
    const fetch = serve(routes({ "/commits?per_page=1": () => reply([{ commit: { author: { date: "2024-01-01T00:00:00Z" } } }]) }));

    expect((await fetchRepo("eoussama/dx")).started).toBe("2024-01-01T00:00:00Z");
    expect(count(fetch, "/commits?per_page=1&page=37")).toBe(0);
  });

  it("knows no first commit nor tag for an empty repository, which GitHub answers 409", async () => {
    const fetch = serve(routes({
      "/commits?per_page=1": () => reply({ message: "Git Repository is empty." }, { status: 409 }),
      "/tags?per_page=100": () => reply([]),
    }));
    const stats = await fetchRepo("eoussama/dx");

    expect([stats.started, stats.tag]).toEqual([null, null]);
    expect(paths(fetch)).toEqual(["", "/commits?per_page=1", "/tags?per_page=100"]);
  });

  it("knows no first commit when its page can't be read or names none", async () => {
    serve(routes({ "/commits?per_page=1&page=37": () => reply({ message: "Conflict" }, { status: 409 }) }));
    expect((await fetchRepo("eoussama/dx")).started).toBeNull();

    serve(routes({ "/commits?per_page=1&page=37": () => reply([]) }));
    expect((await fetchRepo("eoussama/dx")).started).toBeNull();

    serve(routes({ "/commits?per_page=1&page=37": () => reply([{ commit: {} }]) }));
    expect((await fetchRepo("eoussama/dx")).started).toBeNull();

    serve(routes({ "/commits?per_page=1": () => reply([{}]) }));
    expect((await fetchRepo("eoussama/dx")).started).toBeNull();
  });

  it("knows no tag when GitHub lists none it can date", async () => {
    serve(routes({ "/tags?per_page=100": () => reply({ message: "Conflict" }, { status: 409 }) }));
    expect((await fetchRepo("eoussama/dx")).tag).toBeNull();

    const fetch = serve(routes({ "/tags?per_page=100": () => reply([{ name: "v1.0.0", commit: { sha: "" } }]) }));

    expect((await fetchRepo("eoussama/dx")).tag).toBeNull();
    expect(paths(fetch).filter(path => path.startsWith("/commits/"))).toEqual([]);
  });

  it("leaves a tag's date blank when its commit has none", async () => {
    serve(routes({ "/commits/b2": () => reply({ message: "Conflict" }, { status: 409 }) }));
    expect((await fetchRepo("eoussama/dx")).tag).toStrictEqual({ name: "v1.10.0", date: "" });

    serve(routes({ "/commits/b2": () => reply({ commit: {} }) }));
    expect((await fetchRepo("eoussama/dx")).tag).toStrictEqual({ name: "v1.10.0", date: "" });
  });

  it("takes the latest tag by version, not as text", async () => {
    expect(await latest(["v1.9.2", "v1.10.0"])).toBe("v1.10.0");
    expect(await latest(["v1.10.0", "v1.9.2"])).toBe("v1.10.0");
    expect(await latest(["v3.0.0", "v1.10.0", "v2.0.0"])).toBe("v3.0.0");
    expect(await latest(["v9.0.0", "v10.0.0"])).toBe("v10.0.0");
    expect(await latest(["v10.0.0", "v9.0.0"])).toBe("v10.0.0");
  });

  it("takes a release over its pre-releases, and a newer pre-release over an older release", async () => {
    expect(await latest(["v2.0.0-beta.1", "v2.0.0"])).toBe("v2.0.0");
    expect(await latest(["v2.0.0", "v2.0.0-beta.1"])).toBe("v2.0.0");
    expect(await latest(["v1.9.9", "v2.0.0-rc.1"])).toBe("v2.0.0-rc.1");
    expect(await latest(["v2.0.0-rc.1", "v1.9.9"])).toBe("v2.0.0-rc.1");
  });

  it("orders pre-releases by their numbers", async () => {
    expect(await latest(["v2.0.0-beta.9", "v2.0.0-beta.10"])).toBe("v2.0.0-beta.10");
    expect(await latest(["v2.0.0-beta.10", "v2.0.0-beta.9"])).toBe("v2.0.0-beta.10");
  });

  it("reads a missing part of a version as zero", async () => {
    expect(await latest(["v1.2", "v1.2.1"])).toBe("v1.2.1");
    expect(await latest(["v1.2.1", "v1.2"])).toBe("v1.2.1");
    expect(await latest(["v1.2", "1.2.1"])).toBe("1.2.1");
    expect(await latest(["1.2.1", "v1.2"])).toBe("1.2.1");
    expect(await latest(["v1.2.0", "v1.2"])).toBe("v1.2.0");
    expect(await latest(["v1.2", "v1.2.0"])).toBe("v1.2.0");
  });

  it("orders names that aren't versions as text, after any version", async () => {
    expect(await latest(["latest", "nightly"])).toBe("nightly");
    expect(await latest(["nightly", "latest"])).toBe("nightly");
    expect(await latest(["nightly", "v0.1.0"])).toBe("v0.1.0");
    expect(await latest(["v0.1.0", "nightly"])).toBe("v0.1.0");
  });

  it("gives up after three tries, 600 ms apart, when GitHub keeps refusing", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    const fetch = serve(routes({ "": () => reply({ message: "API rate limit exceeded" }, { status: 403 }) }));
    const outcome = settle(fetchRepo("eoussama/dx"));

    await vi.advanceTimersByTimeAsync(0);
    expect(count(fetch, "")).toBe(1);
    await vi.advanceTimersByTimeAsync(599);
    expect(count(fetch, "")).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(count(fetch, "")).toBe(2);
    await vi.advanceTimersByTimeAsync(599);
    expect(count(fetch, "")).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(count(fetch, "")).toBe(3);
    await vi.runAllTimersAsync();

    expect(count(fetch, "")).toBe(3);
    expect(await outcome).toStrictEqual({ error: new Error("GitHub answered 403 for eoussama/dx") });
  });

  it("tries again after a failure, and goes on once GitHub answers", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    let tries = 0;
    const fetch = serve(routes({ "": () => ++tries === 1 ? reply({}, { status: 500 }) : routes()[""]!() }));
    const outcome = settle(fetchRepo("eoussama/dx"));

    await vi.advanceTimersByTimeAsync(600);

    expect(await outcome).toStrictEqual({ value: DETAILS });
    expect(count(fetch, "")).toBe(2);
  });

  it("says which request GitHub refused", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    const fetch = serve(routes({ "/tags?per_page=100": () => reply({ message: "Too many requests" }, { status: 429 }) }));
    const outcome = settle(fetchRepo("eoussama/dx"));

    await vi.runAllTimersAsync();

    expect(await outcome).toStrictEqual({ error: new Error("GitHub answered 429 for eoussama/dx/tags?per_page=100") });
    expect(count(fetch, "/tags?per_page=100")).toBe(3);
  });

  it("gives up on a request GitHub takes over 8 seconds to answer, three times", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    const fetch = serve(routes({ "": () => new Promise<Response>(() => {}) }));
    let settled = false;
    const outcome = settle(fetchRepo("eoussama/dx")).finally(() => {
      settled = true;
    });

    await vi.advanceTimersByTimeAsync(7999);
    expect(count(fetch, "")).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(count(fetch, "")).toBe(1);
    await vi.advanceTimersByTimeAsync(599);
    expect(count(fetch, "")).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(count(fetch, "")).toBe(2);
    await vi.advanceTimersByTimeAsync(8600);
    expect(count(fetch, "")).toBe(3);
    await vi.advanceTimersByTimeAsync(7999);
    expect(settled).toBe(false);
    await vi.advanceTimersByTimeAsync(1);

    expect(settled).toBe(true);
    expect(count(fetch, "")).toBe(3);
    expect((await outcome).error).toStrictEqual(new TimeoutError("Operation timed out after 8000ms"));
  });

  it("gives up when GitHub can't be reached", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });

    const fetch = serve(routes({ "": () => Promise.reject(new TypeError("fetch failed")) }));
    const outcome = settle(fetchRepo("eoussama/dx"));

    await vi.runAllTimersAsync();

    expect(await outcome).toStrictEqual({ error: new TypeError("fetch failed") });
    expect(count(fetch, "")).toBe(3);
  });
});
