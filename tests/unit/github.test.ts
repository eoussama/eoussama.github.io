import type { RepoStats } from "~/lib/github-api";

import { beforeEach, describe, expect, it, vi } from "vitest";



const { fetchRepo, SAVED } = vi.hoisted(() => ({
  fetchRepo: vi.fn(),
  SAVED: {
    stars: 5,
    forks: 0,
    language: "TypeScript",
    created: "2021-05-04T10:00:00Z",
    pushed: "2026-11-01T00:00:00Z",
    description: "Saved earlier.",
    homepage: null,
    archived: false,
    started: "2021-05-04T10:00:01Z",
    tag: { name: "v1.0.0", date: "2026-10-01T00:00:00Z" },
  } satisfies RepoStats,
}));

vi.mock("~/data/github.json", () => ({ default: { fetchedAt: "2026-11-17T00:00:00.000Z", repos: { "eoussama/dx": SAVED } } }));
vi.mock("~/lib/github-api", async importOriginal => ({ ...(await importOriginal<typeof import("~/lib/github-api")>()), fetchRepo }));

const LIVE: RepoStats = { ...SAVED, stars: 12, description: "Fetched just now." };

/**
 * The module, fresh: repoStats() keeps what it found for each repository.
 *
 * @returns repoStats()
 */
async function load() {
  vi.resetModules();

  return (await import("~/lib/github")).repoStats;
}

beforeEach(() => {
  fetchRepo.mockReset();
  vi.stubEnv("DEV", false);
  vi.stubEnv("GITHUB_OFFLINE", "");
  vi.stubEnv("GITHUB_TOKEN", "");
});

describe("repoStats", () => {
  it("reads the saved snapshot in development, without asking GitHub", async () => {
    vi.stubEnv("DEV", true);

    const repoStats = await load();

    expect(await repoStats("https://github.com/eoussama/dx")).toStrictEqual(SAVED);
    expect(fetchRepo).not.toHaveBeenCalled();
  });

  it("reads the saved snapshot offline, without asking GitHub", async () => {
    vi.stubEnv("GITHUB_OFFLINE", "1");

    const repoStats = await load();

    expect(await repoStats("https://github.com/eoussama/dx")).toStrictEqual(SAVED);
    expect(fetchRepo).not.toHaveBeenCalled();
  });

  it("knows nothing offline of a repository the snapshot doesn't have", async () => {
    vi.stubEnv("GITHUB_OFFLINE", "1");

    const repoStats = await load();

    expect(await repoStats("https://github.com/eoussama/new")).toBeNull();
  });

  it("fetches a build's details live, with the token", async () => {
    vi.stubEnv("GITHUB_TOKEN", "secret");
    fetchRepo.mockResolvedValue(LIVE);

    const repoStats = await load();

    expect(await repoStats("https://github.com/EOussama/DX/")).toStrictEqual(LIVE);
    expect(fetchRepo.mock.calls).toEqual([["eoussama/dx", "secret"]]);
  });

  it("fetches without a token when there is none", async () => {
    vi.stubEnv("GITHUB_TOKEN", undefined);
    fetchRepo.mockResolvedValue(LIVE);

    const repoStats = await load();

    expect(await repoStats("https://github.com/eoussama/dx")).toStrictEqual(LIVE);
    expect(fetchRepo.mock.calls).toEqual([["eoussama/dx", undefined]]);
  });

  it("falls back on the snapshot, and says so, when GitHub fails", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    fetchRepo.mockRejectedValue(new Error("GitHub answered 403 for eoussama/dx"));

    const repoStats = await load();

    expect(await repoStats("https://github.com/eoussama/dx")).toStrictEqual(SAVED);
    expect(warn.mock.calls).toEqual([["[github] GitHub answered 403 for eoussama/dx; using the saved snapshot."]]);
  });

  it("knows nothing of a repository GitHub fails on and the snapshot doesn't have", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    fetchRepo.mockRejectedValue(new Error("GitHub answered 404 for eoussama/gone"));

    const repoStats = await load();

    expect(await repoStats("https://github.com/eoussama/gone")).toBeNull();
  });

  it("asks once per repository, however its address is written", async () => {
    fetchRepo.mockImplementation(async (slug: string) => ({ ...LIVE, description: slug }));

    const repoStats = await load();
    const first = repoStats("https://github.com/eoussama/dx");

    expect(repoStats("https://github.com/EOussama/dx/")).toBe(first);
    expect((await repoStats("https://github.com/eoussama/core"))?.description).toBe("eoussama/core");
    expect((await first)?.description).toBe("eoussama/dx");
    expect(fetchRepo.mock.calls).toEqual([["eoussama/dx", ""], ["eoussama/core", ""]]);
  });
});
