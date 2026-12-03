import type { Entry } from "../stubs/astro-content";

import { describe, expect, it, vi } from "vitest";

import { FACETS, LIST_PATHS, PARTS, partsPath } from "~/lib/lists";



// No repository's details: no network, and no saved snapshot to drift under the tests.
vi.mock("~/lib/github", () => ({ repoStats: vi.fn(async () => null) }));

/**
 * The lists module afresh, over the given projects and posts. The projects are read
 * once per module (lib/projects.ts), so each set of them needs a module of its own.
 *
 * @param projects - What the projects collection holds
 * @param posts - What the posts collection holds
 * @returns The module
 */
async function load(projects: Entry[], posts: Entry[] = []) {
  vi.resetModules();

  const { setCollection } = await import("../stubs/astro-content");

  setCollection("projects", projects);
  setCollection("posts", posts);

  return import("~/lib/lists");
}

/**
 * A project's entry, with the defaults its schema fills in.
 *
 * @param id - Its file's name
 * @param data - What its file says
 * @returns The entry
 */
function project(id: string, data: Record<string, unknown>): Entry {
  return {
    id,
    data: { featured: false, org: null, language: null, languages: [], tools: [], year: null, repo: null, live: null, links: [], tags: [], role: null, note: null, draft: false, ...data },
  };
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

// Out of order on purpose: the lists follow each project's `order`.
const PROJECTS = [
  project("pulse", { name: "pulse", order: 4, kind: "private", type: "tool", languages: ["Python"], year: 2024, tags: ["Twitch"], blurb: { en: "Stream alerts.", fr: "Des alertes de stream." } }),
  project("relay", { name: "relay", order: 1, kind: "side-project", type: "site", org: "Relay", languages: ["TypeScript"], tools: ["Vue"], year: 2023, tags: ["AI", "Web"], blurb: { en: "Messages between services.", fr: "Des messages entre services." } }),
  project("circus", { name: "circus", order: 2, kind: "contribution", type: "app", org: "nakamaorg", repo: "https://github.com/nakamaorg/circus", languages: ["Rust"], tools: ["Vite"], year: 2025, tags: ["Desktop"], blurb: { en: "A party game." } }),
  project("core", { name: "core", brand: "True Drive", order: 3, kind: "commissioned", type: "app", repo: "https://github.com/true-drive/core", languages: ["Go", "Rust"], tools: ["Vite", "Tauri"], tags: ["Web"], blurb: { en: "Data from the road.", fr: "Des données de la route." } }),
];

// Oldest first on purpose: the list runs newest first.
const POSTS = [
  post("lint/en", { title: "One lint config", date: new Date("2024-06-01"), summary: "Why one config.", tags: ["AI", "Tooling"] }),
  post("jev/en", { title: "Jev", date: new Date("2026-03-03"), summary: "A small language.", tags: ["Rust", "Compilers"] }),
  post("jev/fr", { title: "Jev, en français", date: new Date("2026-03-03"), summary: "Un petit langage.", tags: ["Rust", "Compilers"] }),
  post("jev/ar", { title: "جيف", date: new Date("2026-03-03"), summary: "لغة صغيرة.", tags: ["Rust", "Compilers"] }),
  post("rag/en", { title: "RAG", date: new Date("2026-01-10"), summary: "Retrieval, plainly.", tags: [] }),
  post("local-models/en", { title: "Local models", date: new Date("2025-11-20"), summary: "Models at home.", tags: ["AI"] }),
];

describe("the lists' places", () => {
  it("puts each list at its page, and its parts in a folder under it", () => {
    expect(LIST_PATHS).toStrictEqual({ work: "projects/", writing: "posts/" });
    expect(partsPath("work")).toBe("projects/parts/");
    expect(partsPath("writing")).toBe("posts/parts/");
    expect(PARTS).toStrictEqual(["items", "filters"]);
  });

  it("filters each list by its own facets, in the order they show", () => {
    expect(FACETS).toStrictEqual({
      work: ["language", "year", "type", "access", "org", "tool", "tag"],
      writing: ["topic", "year"],
    });
  });
});

describe("getList, of the projects", () => {
  it("lists every project in its order, in the page's language, with what each is found by", async () => {
    const { getList } = await load(PROJECTS);

    expect((await getList("work", "fr")).items).toStrictEqual([
      {
        name: "relay",
        owner: null,
        path: "projects/relay/",
        href: "/p/fr/projects/relay/",
        kind: "Projet perso",
        blurb: "Des messages entre services.",
        icon: "z-star",
        facets: { language: ["TypeScript"], year: "2023", type: "site", access: "private", org: "Relay", tool: ["Vue"], tag: ["AI", "Web"] },
        keywords: "relay des messages entre services. projet perso typescript 2023 site private relay vue ai web ia web",
        more: "side-project",
      },
      {
        name: "circus",
        owner: "nakamaorg",
        path: "projects/circus/",
        href: "/p/fr/projects/circus/",
        kind: "Contribution",
        blurb: "A party game.",
        icon: "z-star",
        facets: { language: ["Rust"], year: "2025", type: "app", access: "open", org: "nakamaorg", tool: ["Vite"], tag: ["Desktop"] },
        keywords: "circus a party game. contribution rust 2025 app open nakamaorg vite desktop bureau",
        more: "contribution",
      },
      {
        name: "core",
        owner: null,
        path: "projects/core/",
        href: "/p/fr/projects/core/",
        kind: "Sur commande",
        blurb: "Des données de la route.",
        icon: "z-star",
        facets: { language: ["Go", "Rust"], year: "", type: "app", access: "open", org: "", tool: ["Vite", "Tauri"], tag: ["Web"] },
        keywords: "core des données de la route. sur commande go rust  app open  vite tauri web web true drive",
        more: "commissioned",
      },
      {
        name: "pulse",
        owner: null,
        path: "projects/pulse/",
        href: "/p/fr/projects/pulse/",
        kind: "Privé",
        blurb: "Des alertes de stream.",
        icon: "z-star",
        facets: { language: ["Python"], year: "2024", type: "tool", access: "private", org: "", tool: [], tag: ["Twitch"] },
        keywords: "pulse des alertes de stream. privé python 2024 tool private  twitch ",
        more: "private",
      },
    ]);
  });

  it("groups the filters in the page's language: years newest first, languages, tools and tags most used first, the rest as they come", async () => {
    const { getList } = await load(PROJECTS);
    const sheet = await getList("work", "fr");

    expect(sheet.list).toBe("work");
    expect(sheet.groups).toStrictEqual([
      {
        key: "language",
        label: "Langage",
        options: [
          { value: "Rust", label: "Rust", count: 2 },
          { value: "Go", label: "Go", count: 1 },
          { value: "Python", label: "Python", count: 1 },
          { value: "TypeScript", label: "TypeScript", count: 1 },
        ],
      },
      {
        key: "year",
        label: "Année",
        options: [
          { value: "2025", label: "2025", count: 1 },
          { value: "2024", label: "2024", count: 1 },
          { value: "2023", label: "2023", count: 1 },
        ],
      },
      {
        key: "type",
        label: "Type",
        options: [
          { value: "site", label: "Site web", count: 1 },
          { value: "app", label: "Application", count: 2 },
          { value: "tool", label: "Outil", count: 1 },
        ],
      },
      {
        key: "access",
        label: "Accès",
        options: [
          { value: "private", label: "Privé", count: 2 },
          { value: "open", label: "Open source", count: 2 },
        ],
      },
      {
        key: "org",
        label: "Organisation",
        options: [
          { value: "Relay", label: "Relay", count: 1 },
          { value: "nakamaorg", label: "nakamaorg", count: 1 },
        ],
      },
      {
        key: "tool",
        label: "Fait avec",
        options: [
          { value: "Vite", label: "Vite", count: 2 },
          { value: "Tauri", label: "Tauri", count: 1 },
          { value: "Vue", label: "Vue", count: 1 },
        ],
      },
      {
        key: "tag",
        label: "Étiquettes",
        options: [
          { value: "Web", label: "Web", count: 2 },
          { value: "Desktop", label: "Bureau", count: 1 },
          { value: "AI", label: "IA", count: 1 },
          { value: "Twitch", label: "Twitch", count: 1 },
        ],
      },
    ]);
  });

  it("speaks English on an English page, and sorts tags as tied by their English names", async () => {
    const { getList } = await load(PROJECTS);
    const sheet = await getList("work", "en");

    expect(sheet.items.map(item => [item.href, item.kind, item.blurb, item.keywords])).toStrictEqual([
      ["/p/projects/relay/", "Side project", "Messages between services.", "relay messages between services. side project typescript 2023 site private relay vue ai web ai web"],
      ["/p/projects/circus/", "Contribution", "A party game.", "circus a party game. contribution rust 2025 app open nakamaorg vite desktop desktop"],
      ["/p/projects/core/", "Commissioned", "Data from the road.", "core data from the road. commissioned go rust  app open  vite tauri web web true drive"],
      ["/p/projects/pulse/", "Private", "Stream alerts.", "pulse stream alerts. private python 2024 tool private  twitch "],
    ]);
    expect(sheet.groups.map(group => [group.key, group.label, group.options.map(option => option.label)])).toStrictEqual([
      ["language", "Language", ["Rust", "Go", "Python", "TypeScript"]],
      ["year", "Year", ["2025", "2024", "2023"]],
      ["type", "Kind", ["Website", "App", "Tool"]],
      ["access", "Access", ["Private", "Open source"]],
      ["org", "Organization", ["Relay", "nakamaorg"]],
      ["tool", "Built with", ["Vite", "Tauri", "Vue"]],
      ["tag", "Tags", ["Web", "AI", "Desktop", "Twitch"]],
    ]);
  });

  it("leaves out every group with one value or none to choose from", async () => {
    const { getList } = await load([
      project("solo", { name: "solo", order: 1, kind: "open-source", type: "extension", repo: "https://github.com/eoussama/solo", blurb: { en: "Alone." } }),
    ]);

    expect(await getList("work", "en")).toStrictEqual({
      list: "work",
      items: [
        {
          name: "solo",
          owner: null,
          path: "projects/solo/",
          href: "/p/projects/solo/",
          kind: "Open source",
          blurb: "Alone.",
          icon: "z-star",
          facets: { language: [], year: "", type: "extension", access: "open", org: "", tool: [], tag: [] },
          keywords: "solo alone. open source  extension open ",
          more: "open-source",
        },
      ],
      groups: [],
    });
  });

  it("sorts only years as numbers: an organization named by a number keeps its place", async () => {
    const { getList } = await load([
      project("piscine", { name: "piscine", order: 1, kind: "contribution", type: "site", org: "42", repo: "https://github.com/42/piscine", blurb: { en: "The pool." } }),
      project("exam", { name: "exam", order: 2, kind: "contribution", type: "tool", org: "1337", repo: "https://github.com/1337/exam", blurb: { en: "The exam." } }),
    ]);

    expect((await getList("work", "en")).groups).toStrictEqual([
      {
        key: "type",
        label: "Kind",
        options: [
          { value: "site", label: "Website", count: 1 },
          { value: "tool", label: "Tool", count: 1 },
        ],
      },
      {
        key: "org",
        label: "Organization",
        options: [
          { value: "42", label: "42", count: 1 },
          { value: "1337", label: "1337", count: 1 },
        ],
      },
    ]);
  });
});

describe("getList, of the posts", () => {
  it("lists the posts newest first, each in the page's language where it has one and marked as English where not", async () => {
    const { getList } = await load([], POSTS);

    expect(await getList("writing", "fr")).toStrictEqual({
      list: "writing",
      items: [
        {
          name: "Jev, en français",
          path: "posts/jev/",
          href: "/p/fr/posts/jev/",
          kind: "3 mars 2026",
          blurb: "Un petit langage.",
          icon: "z-cross",
          facets: { topic: "Rust", year: "2026" },
          lang: undefined,
          dir: undefined,
          keywords: "jev, en français un petit langage. 3 mars 2026 rust 2026",
          more: "rust compilers",
        },
        {
          name: "RAG",
          path: "posts/rag/",
          href: "/p/fr/posts/rag/",
          kind: "10 janvier 2026",
          blurb: "Retrieval, plainly.",
          icon: "z-cross",
          facets: { topic: "", year: "2026" },
          lang: "en",
          dir: "ltr",
          keywords: "rag retrieval, plainly. 10 janvier 2026  2026",
          more: "",
        },
        {
          name: "Local models",
          path: "posts/local-models/",
          href: "/p/fr/posts/local-models/",
          kind: "20 novembre 2025",
          blurb: "Models at home.",
          icon: "z-cross",
          facets: { topic: "AI", year: "2025" },
          lang: "en",
          dir: "ltr",
          keywords: "local models models at home. 20 novembre 2025 ai 2025",
          more: "ai",
        },
        {
          name: "One lint config",
          path: "posts/lint/",
          href: "/p/fr/posts/lint/",
          kind: "1 juin 2024",
          blurb: "Why one config.",
          icon: "z-cross",
          facets: { topic: "AI", year: "2024" },
          lang: "en",
          dir: "ltr",
          keywords: "one lint config why one config. 1 juin 2024 ai 2024",
          more: "ai tooling",
        },
      ],
      groups: [
        {
          key: "topic",
          label: "Sujet",
          options: [
            { value: "Rust", label: "Rust", count: 1 },
            { value: "AI", label: "AI", count: 2 },
          ],
        },
        {
          key: "year",
          label: "Année",
          options: [
            { value: "2026", label: "2026", count: 2 },
            { value: "2025", label: "2025", count: 1 },
            { value: "2024", label: "2024", count: 1 },
          ],
        },
      ],
    });
  });

  it("marks no post on an English page", async () => {
    const { getList } = await load([], POSTS);
    const sheet = await getList("writing", "en");

    expect(sheet.items.map(item => [item.name, item.href, item.kind, item.lang, item.dir])).toStrictEqual([
      ["Jev", "/p/posts/jev/", "3 March 2026", undefined, undefined],
      ["RAG", "/p/posts/rag/", "10 January 2026", undefined, undefined],
      ["Local models", "/p/posts/local-models/", "20 November 2025", undefined, undefined],
      ["One lint config", "/p/posts/lint/", "1 June 2024", undefined, undefined],
    ]);
    expect(sheet.groups.map(group => [group.key, group.label])).toStrictEqual([["topic", "Topic"], ["year", "Year"]]);
  });

  it("marks an English post on a right-to-left page as English and left to right, and the page's own post as neither", async () => {
    const { getList } = await load([], POSTS);
    const sheet = await getList("writing", "ar");

    expect(sheet.items.map(item => [item.name, item.href, item.kind, item.lang, item.dir])).toStrictEqual([
      ["جيف", "/p/ar/posts/jev/", "3 مارس 2026", undefined, undefined],
      ["RAG", "/p/ar/posts/rag/", "10 يناير 2026", "en", "ltr"],
      ["Local models", "/p/ar/posts/local-models/", "20 نونبر 2025", "en", "ltr"],
      ["One lint config", "/p/ar/posts/lint/", "1 يونيو 2024", "en", "ltr"],
    ]);
    expect(sheet.groups.map(group => [group.key, group.label])).toStrictEqual([["topic", "الموضوع"], ["year", "السنة"]]);
  });

  it("leaves out the groups of a single post", async () => {
    const { getList } = await load([], [post("jev/en", { title: "Jev", date: new Date("2026-03-03"), summary: "A small language.", tags: ["Rust"] })]);

    expect((await getList("writing", "en")).groups).toStrictEqual([]);
  });

  it("lists nothing when there are no posts", async () => {
    const { getList } = await load([], []);

    expect(await getList("writing", "en")).toStrictEqual({ list: "writing", items: [], groups: [] });
  });
});
