import type { Entry } from "../stubs/astro-content";

import type { RepoStats } from "~/lib/github-api";
import type { Project } from "~/lib/projects";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { fullName, pick, projectPath } from "~/lib/projects";



const { repoStats } = vi.hoisted(() => ({ repoStats: vi.fn() }));

vi.mock("~/lib/github", () => ({ repoStats }));

const DX = "https://github.com/eoussama/dx";
const CIRCUS = "https://github.com/nakamaorg/circus";
const CIRCUS_API = "https://github.com/nakamaorg/circus-api";
const LIB = "https://github.com/someone/lib";

/**
 * What GitHub knows of a repository.
 *
 * @param details - What differs from the defaults
 * @returns The details
 */
function stats(details: Partial<RepoStats> = {}): RepoStats {
  return {
    stars: 7,
    forks: 1,
    language: "TypeScript",
    created: "2021-05-04T10:00:00Z",
    pushed: "2026-11-30T19:04:05Z",
    description: "A repository.",
    homepage: null,
    archived: false,
    started: "2021-05-04T10:00:01Z",
    tag: { name: "v1.2.0", date: "2026-10-01T08:00:00Z" },
    ...details,
  };
}

/**
 * A project's entry, as the projects collection holds it once its schema has filled
 * in the defaults.
 *
 * @param id - Its file's name
 * @param data - What its file says, beyond the defaults
 * @returns The entry
 */
function project(id: string, data: Record<string, unknown> = {}): Entry {
  return {
    id,
    data: {
      name: id,
      order: 1,
      featured: false,
      kind: "open-source",
      type: "tool",
      org: null,
      language: null,
      languages: [],
      tools: [],
      year: null,
      repo: null,
      live: null,
      links: [],
      tags: [],
      role: null,
      blurb: { en: `What ${id} is.` },
      note: null,
      draft: false,
      ...data,
    },
  };
}

/**
 * The projects module and the collections it reads, fresh: getProjects() keeps what it
 * found the first time.
 *
 * @param entries - What the projects collection holds
 * @param known - What GitHub knows, by repository address
 * @returns The module, and the stand-in for Astro's collections it reads
 */
async function load(entries: Entry[], known: Record<string, RepoStats> = {}) {
  vi.resetModules();
  repoStats.mockReset();
  repoStats.mockImplementation(async (url: string) => known[url] ?? null);

  const content = await import("../stubs/astro-content");

  content.setCollection("projects", entries);

  return { content, ...(await import("~/lib/projects")) };
}

/**
 * Finds a project by its id.
 *
 * @param projects - The projects
 * @param id - The id
 * @returns The project
 */
function byId(projects: Project[], id: string): Project {
  return projects.find(p => p.id === id)!;
}

beforeEach(() => {
  vi.stubEnv("DEV", false);
});

describe("getProjects", () => {
  it("gives every project in its order, lowest first", async () => {
    const { getProjects } = await load([project("c", { order: 3 }), project("a", { order: 1 }), project("d", { order: 10 }), project("b", { order: 2 })]);

    expect((await getProjects()).map(p => p.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("fills a public project in from GitHub", async () => {
    const dx = stats();
    const { getProjects } = await load([project("dx", { repo: DX, org: "eoussama", tools: ["ESLint"] })], { [DX]: dx });
    const [only] = await getProjects();

    expect(only).toStrictEqual({
      ...project("dx", { tools: ["ESLint"] }).data,
      id: "dx",
      org: "eoussama",
      repo: DX,
      repos: [{ url: DX, stats: dx }],
      owner: "eoussama",
      access: "open",
      language: "TypeScript",
      languages: ["TypeScript"],
      year: 2021,
      stats: dx,
      started: "2021-05-04T10:00:01Z",
      active: "2026-10-01T08:00:00Z",
    });
    expect(repoStats.mock.calls).toEqual([[DX]]);
  });

  it("reads every repository, the main one first, its details from the main one", async () => {
    const circus = stats({ language: "Go", created: "2019-02-03T00:00:00Z" });
    const { getProjects } = await load([project("circus", { repo: [CIRCUS, CIRCUS_API], org: "nakamaorg" })], { [CIRCUS]: circus });
    const [only] = await getProjects();

    expect(only!.repo).toBe(CIRCUS);
    expect(only!.repos).toStrictEqual([{ url: CIRCUS, stats: circus }, { url: CIRCUS_API, stats: null }]);
    expect(only!.stats).toBe(circus);
    expect(only!.year).toBe(2019);
    expect(only!.language).toBe("Go");
    expect(repoStats.mock.calls).toEqual([[CIRCUS], [CIRCUS_API]]);
  });

  it("keeps what the project's file says over what GitHub says", async () => {
    const { getProjects } = await load([
      project("given", { repo: DX, language: "C#", year: 2018, started: new Date("2017-06-01T00:00:00Z"), active: new Date("2020-01-02T00:00:00Z"), access: "private" }),
      project("listed", { repo: DX, languages: ["Rust", "C"] }),
    ], { [DX]: stats({ language: "Go" }) });
    const projects = await getProjects();
    const given = byId(projects, "given");
    const listed = byId(projects, "listed");

    expect([given.language, given.languages, given.year, given.started, given.active, given.access]).toEqual(["C#", ["C#"], 2018, "2017-06-01T00:00:00.000Z", "2020-01-02T00:00:00.000Z", "private"]);
    expect([listed.language, listed.languages]).toEqual(["Rust", ["Rust", "C"]]);
  });

  it("knows a private project has nothing from GitHub", async () => {
    const { getProjects } = await load([project("secret", { kind: "private" })]);
    const [only] = await getProjects();

    expect([only!.repo, only!.repos, only!.stats, only!.access, only!.language, only!.languages, only!.year, only!.started, only!.active])
      .toEqual([null, [], null, "private", null, [], null, null, null]);
    expect(repoStats).not.toHaveBeenCalled();
  });

  it("calls a project open when it says so, even without a repository", async () => {
    const { getProjects } = await load([project("shown", { access: "open" })]);

    expect((await getProjects())[0]!.access).toBe("open");
  });

  it("knows nothing of when a contribution's work began or was last active, nor its year", async () => {
    const { getProjects } = await load([project("lib", { kind: "contribution", repo: LIB, org: "someone", started: new Date("2024-01-01T00:00:00Z"), active: new Date("2024-02-01T00:00:00Z") })], { [LIB]: stats() });
    const [only] = await getProjects();

    expect([only!.year, only!.started, only!.active, only!.language, only!.owner]).toEqual([null, null, null, "TypeScript", "someone"]);
  });

  it("knows no year, start or activity that GitHub leaves blank", async () => {
    const { getProjects } = await load([project("blank", { repo: DX })], { [DX]: stats({ created: "", started: null, tag: { name: "v0.1.0", date: "" } }) });
    const [only] = await getProjects();

    expect([only!.year, only!.started, only!.active]).toEqual([null, null, null]);
  });

  it("knows no start or activity GitHub doesn't give", async () => {
    const { getProjects } = await load([project("bare", { repo: DX })], { [DX]: stats({ started: undefined, tag: undefined }) });
    const [only] = await getProjects();

    expect([only!.started, only!.active]).toEqual([null, null]);
  });

  it("never takes a framework GitHub reports for a language", async () => {
    const frameworks = ["Vue", "Svelte", "Astro", "MDX"];
    const urls = frameworks.map(name => `https://github.com/eoussama/${name.toLowerCase()}`);
    const { getProjects } = await load(
      [...frameworks.map((name, i) => project(name, { repo: urls[i], order: i })), project("go", { repo: DX, order: 9 })],
      { ...Object.fromEntries(urls.map((url, i) => [url, stats({ language: frameworks[i]! })])), [DX]: stats({ language: "Go" }) },
    );

    expect((await getProjects()).map(p => [p.id, p.language, p.languages])).toEqual([
      ["Vue", null, []],
      ["Svelte", null, []],
      ["Astro", null, []],
      ["MDX", null, []],
      ["go", "Go", ["Go"]],
    ]);
  });

  it("names the organization unless the project is named after it", async () => {
    const { getProjects } = await load([
      project("circus", { org: "nakamaorg", order: 1 }),
      project("true-drive", { name: "true-drive", org: "  True   Drive ", order: 2 }),
      project("same", { name: "Same Name", org: "same-name", order: 3 }),
      project("alone", { order: 4 }),
      project("close", { name: "true-drive", org: "True-Drive-", order: 5 }),
    ]);

    expect((await getProjects()).map(p => p.owner)).toEqual(["nakamaorg", null, null, null, "True-Drive-"]);
  });

  it("leaves drafts out of the built site", async () => {
    const { getProjects } = await load([project("shown", { order: 2 }), project("waiting", { order: 1, draft: true, repo: DX })]);

    expect((await getProjects()).map(p => p.id)).toEqual(["shown"]);
    expect(repoStats).not.toHaveBeenCalled();
  });

  it("shows drafts in development", async () => {
    vi.stubEnv("DEV", true);

    const { getProjects } = await load([project("shown", { order: 2 }), project("waiting", { order: 1, draft: true })]);

    expect((await getProjects()).map(p => p.id)).toEqual(["waiting", "shown"]);
  });

  it("reads the projects once", async () => {
    const { content, getProjects } = await load([project("dx", { repo: DX })], { [DX]: stats() });
    const first = getProjects();

    expect(getProjects()).toBe(first);
    await first;
    expect(getProjects()).toBe(first);
    expect(content.getCollection).toHaveBeenCalledTimes(1);
    expect(content.getCollection.mock.calls[0]![0]).toBe("projects");
    expect(repoStats).toHaveBeenCalledTimes(1);
  });
});

describe("fullName", () => {
  it("names a project with its organization", () => {
    expect(fullName({ name: "circus", owner: "nakamaorg" } as Project)).toBe("nakamaorg/circus");
  });

  it("names a project alone when it shows no organization", () => {
    expect(fullName({ name: "dx", owner: null } as Project)).toBe("dx");
  });
});

describe("pick", () => {
  const text = { en: "A tool.", fr: "Un outil.", ja: "" };

  it("picks the text in the page's language", () => {
    expect(pick(text, "fr")).toBe("Un outil.");
    expect(pick(text, "en")).toBe("A tool.");
  });

  it("falls back on English", () => {
    expect(pick(text, "es")).toBe("A tool.");
  });

  it("keeps a text written blank in a language", () => {
    expect(pick(text, "ja")).toBe("");
  });

  it("gives nothing when there is no text", () => {
    expect(pick(null, "fr")).toBe("");
    expect(pick(undefined, "en")).toBe("");
  });
});

describe("projectPath", () => {
  it("puts a project under projects/, by its id", () => {
    expect(projectPath({ id: "patho-draft" } as Project)).toBe("projects/patho-draft/");
  });
});
