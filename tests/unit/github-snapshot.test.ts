import type { MockInstance } from "vitest";

import type { RepoStats } from "~/lib/github-api";

import process from "node:process";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";



const { fetchRepo, readdir, readFile, writeFile } = vi.hoisted(() => ({ fetchRepo: vi.fn(), readdir: vi.fn(), readFile: vi.fn(), writeFile: vi.fn() }));

vi.mock("node:fs/promises", () => ({ readdir, readFile, writeFile }));
vi.mock("~/lib/github-api", async importOriginal => ({ ...(await importOriginal<typeof import("~/lib/github-api")>()), fetchRepo }));

/** Where the tool reads the projects, and where it saves the snapshot. */
const PROJECTS = new URL("../../src/content/projects/", import.meta.url).href;
const TARGET = new URL("../../src/data/github.json", import.meta.url).href;

/**
 * The projects' files: one repository on the line, a list of them (one named again,
 * written another way), none, a list flush with its key, and an empty file.
 */
const FILES: Record<string, string> = {
  "zeta.yaml": "name: zeta\norder: 3\nrepo: https://github.com/eoussama/Zeta\nlinks:\n  - https://www.npmjs.com/package/zeta\n",
  "circus.yaml": "name: circus\norg: nakamaorg\nrepo:\n  - https://github.com/nakamaorg/circus\n  - https://github.com/nakamaorg/circus-api/\n  - https://github.com/eoussama/zeta/\nlive: https://circus.example\n",
  "secret.yaml": "name: secret\nkind: private\nrepo: null\nblurb:\n  en: \"Its repo: is private.\"\n",
  "flush.yaml": "name: flush\nrepo:\n- https://github.com/eoussama/Flush\n",
  "empty.yaml": "",
  "README.md": "repo: https://github.com/eoussama/readme\n",
  "old.yml": "repo: https://github.com/eoussama/old\n",
};

/** Every repository the files name, once each, in order. */
const SLUGS = ["eoussama/flush", "eoussama/zeta", "nakamaorg/circus", "nakamaorg/circus-api"];

/**
 * What GitHub knows of a repository.
 *
 * @param stars - Its stars
 * @returns The details
 */
function stats(stars: number): RepoStats {
  return { stars, forks: 0, language: "Go", created: "2020-01-01T00:00:00Z", pushed: "2026-01-01T00:00:00Z", description: null, homepage: null, archived: false, started: "2020-01-01T00:00:00Z", tag: null };
}

/**
 * Runs the tool, as `pnpm snapshot` does, until it says it is done.
 *
 * @param done - What it says last
 * @param stream - Where it says it: its log, or its errors
 * @returns Once it has said it
 */
async function run(done: string, stream: MockInstance): Promise<void> {
  vi.resetModules();
  await import("../../tools/github-snapshot.ts");
  await vi.waitFor(() => expect(stream).toHaveBeenCalledWith(done));
}

let log: MockInstance;
let error: MockInstance;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-03T10:00:00.000Z") });
  log = vi.spyOn(console, "log").mockImplementation(() => {});
  error = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubEnv("GITHUB_TOKEN", "secret");
  process.exitCode = undefined;

  readdir.mockReset();
  readdir.mockResolvedValue(Object.keys(FILES));
  readFile.mockReset();
  readFile.mockImplementation(async (url: URL) => {
    const text = FILES[url.href.slice(PROJECTS.length)];

    if (text === undefined || !url.href.startsWith(PROJECTS)) {
      throw new Error(`ENOENT: ${url.href}`);
    }

    return text;
  });
  writeFile.mockReset();
  writeFile.mockResolvedValue(undefined);
  fetchRepo.mockReset();
  fetchRepo.mockImplementation(async (slug: string) => stats(SLUGS.indexOf(slug) + 1));
});

afterEach(() => {
  vi.useRealTimers();
  process.exitCode = undefined;
});

describe("github-snapshot", () => {
  it("reads every project's file in the projects folder", async () => {
    await run("Saved 4 repositories to src/data/github.json", log);

    expect(readdir.mock.calls.map(([url]) => (url as URL).href)).toEqual([PROJECTS]);
    expect(readFile.mock.calls.map(([url, encoding]) => [(url as URL).href.slice(PROJECTS.length), encoding])).toEqual([
      ["zeta.yaml", "utf8"],
      ["circus.yaml", "utf8"],
      ["secret.yaml", "utf8"],
      ["flush.yaml", "utf8"],
      ["empty.yaml", "utf8"],
    ]);
  });

  it("fetches every repository they name, in order, with the token", async () => {
    await run("Saved 4 repositories to src/data/github.json", log);

    expect(fetchRepo.mock.calls).toEqual(SLUGS.map(slug => [slug, "secret"]));
  });

  it("fetches without a token when there is none", async () => {
    vi.stubEnv("GITHUB_TOKEN", undefined);

    await run("Saved 4 repositories to src/data/github.json", log);

    expect(fetchRepo.mock.calls).toEqual(SLUGS.map(slug => [slug, undefined]));
  });

  it("saves what GitHub says of them, and when", async () => {
    await run("Saved 4 repositories to src/data/github.json", log);

    const snapshot = { fetchedAt: "2026-12-03T10:00:00.000Z", repos: { "eoussama/flush": stats(1), "eoussama/zeta": stats(2), "nakamaorg/circus": stats(3), "nakamaorg/circus-api": stats(4) } };

    expect(writeFile).toHaveBeenCalledTimes(1);
    expect((writeFile.mock.calls[0]![0] as URL).href).toBe(TARGET);
    expect(writeFile.mock.calls[0]![1]).toBe(`${JSON.stringify(snapshot, null, 2)}\n`);
    expect(process.exitCode).toBeUndefined();
  });

  it("says how each repository went, and that it saved them", async () => {
    await run("Saved 4 repositories to src/data/github.json", log);

    expect(log.mock.calls).toEqual([
      ["✓ eoussama/flush ★1"],
      ["✓ eoussama/zeta ★2"],
      ["✓ nakamaorg/circus ★3"],
      ["✓ nakamaorg/circus-api ★4"],
      ["Saved 4 repositories to src/data/github.json"],
    ]);
    expect(error).not.toHaveBeenCalled();
  });

  it("leaves the snapshot as it was when any repository fails, and fails itself", async () => {
    fetchRepo.mockImplementation(async (slug: string) => {
      if (slug === "eoussama/zeta") {
        throw new Error("Operation timed out after 8000ms");
      }

      if (slug === "nakamaorg/circus") {
        throw new Error("GitHub answered 404 for nakamaorg/circus");
      }

      return stats(SLUGS.indexOf(slug) + 1);
    });

    await run("2 repositories failed; the snapshot was left as it was.", error);

    expect(fetchRepo).toHaveBeenCalledTimes(4);
    expect(error.mock.calls).toEqual([
      ["✗ eoussama/zeta: Operation timed out after 8000ms"],
      ["✗ nakamaorg/circus: GitHub answered 404 for nakamaorg/circus"],
      ["2 repositories failed; the snapshot was left as it was."],
    ]);
    expect(log.mock.calls).toEqual([["✓ eoussama/flush ★1"], ["✓ nakamaorg/circus-api ★4"]]);
    expect(writeFile).not.toHaveBeenCalled();
    expect(process.exitCode).toBe(1);
  });
});
