import type { Lang } from "~/i18n/langs";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { CURRENT, versions } from "~/lib/versions";



type Entry = { version: string; ref: string; year: number; title: string; current?: boolean; build?: string };

/*
 * The archive's manifest, this build's version and the titles each language gives the
 * versions, as each test says they are: the real ones grow with every release.
 */
const { entries, titles } = vi.hoisted(() => ({
  entries: [] as Entry[],
  titles: {} as Partial<Record<string, Record<string, string>>>,
}));

vi.mock("../../archive/versions.json", () => ({ default: entries }));
vi.mock("../../package.json", () => ({ default: { version: "0.5.10" } }));
vi.mock("~/i18n/ui", () => ({ ui: (lang: Lang) => ({ versionTitles: titles[lang] ?? {} }) }));

const ARCHIVE: Entry[] = [
  { version: "0.1", ref: "v0.1.0", year: 2018, title: "Original portfolio" },
  { version: "0.2", ref: "v0.2.0^", year: 2021, title: "Portfolio reset" },
  { version: "0.3", ref: "v0.3.1", year: 2023, title: "Redesign", build: "next" },
  { version: "0.4", ref: "v0.4.4", year: 2024, title: "Minimal links page" },
  { version: "0.5", ref: "HEAD", year: 2025, title: "Rebuilt from scratch", build: "astro", current: true },
];

/**
 * The archive's manifest, for the tests that follow.
 *
 * @param list - The versions it lists
 */
function archive(list: Entry[]): void {
  entries.splice(0, entries.length, ...list);
}

beforeEach(() => {
  archive(ARCHIVE);

  for (const lang of Object.keys(titles)) {
    delete titles[lang];
  }
});

describe("the current version", () => {
  it("is this build's major and minor version, from package.json", () => {
    expect(CURRENT).toBe("0.5");
  });

  it("reads whatever version package.json gives", async () => {
    vi.resetModules();
    vi.doMock("../../package.json", () => ({ default: { version: "12.34.56" } }));

    const { CURRENT: other, versions: listed } = await import("~/lib/versions");

    vi.doMock("../../package.json", () => ({ default: { version: "0.5.10" } }));

    expect(other).toBe("12.34");
    expect(listed("en")[0]).toEqual({ name: "v12.34", title: "Rewrite in Astro", year: 2026, href: "/", current: true });
  });
});

describe("versions", () => {
  it("lists every version newest first, the archived ones at /v/<version>/ and this one at the site's own root", () => {
    expect(versions("en")).toEqual([
      { name: "v0.5", title: "Rebuilt from scratch", year: 2025, href: "/", current: true },
      { name: "v0.4", title: "Minimal links page", year: 2024, href: "/v/0.4/", current: false },
      { name: "v0.3", title: "Redesign", year: 2023, href: "/v/0.3/", current: false },
      { name: "v0.2", title: "Portfolio reset", year: 2021, href: "/v/0.2/", current: false },
      { name: "v0.1", title: "Original portfolio", year: 2018, href: "/v/0.1/", current: false },
    ]);
  });

  it("titles each version in the page's language where it has a title, and in the archive's words where not", () => {
    titles.fr = { 0.5: "Réécrit en Astro", 0.3: "Refonte" };

    expect(versions("fr").map(v => v.title)).toEqual(["Réécrit en Astro", "Minimal links page", "Refonte", "Portfolio reset", "Original portfolio"]);
    expect(versions("en").map(v => v.title)).toEqual(["Rebuilt from scratch", "Minimal links page", "Redesign", "Portfolio reset", "Original portfolio"]);
  });

  it("marks only this build's version current, whatever the archive marks", () => {
    archive(ARCHIVE.map(entry => ({ ...entry, current: entry.version === "0.4" })));

    expect(versions("en").map(v => [v.name, v.current, v.href])).toEqual([
      ["v0.5", true, "/"],
      ["v0.4", false, "/v/0.4/"],
      ["v0.3", false, "/v/0.3/"],
      ["v0.2", false, "/v/0.2/"],
      ["v0.1", false, "/v/0.1/"],
    ]);
  });

  it("gives this version a title and year of its own when the archive does not list it", () => {
    archive(ARCHIVE.filter(entry => entry.version !== "0.5"));

    expect(versions("en")[0]).toEqual({ name: "v0.5", title: "Rewrite in Astro", year: 2026, href: "/", current: true });
    expect(versions("en")).toHaveLength(5);

    titles.ja = { 0.5: "Astroで作り直し" };

    expect(versions("ja")[0]).toEqual({ name: "v0.5", title: "Astroで作り直し", year: 2026, href: "/", current: true });
  });

  it("orders by major version, then minor, each as a number", () => {
    archive([
      { version: "0.9", ref: "a", year: 2020, title: "Nine" },
      { version: "0.10", ref: "b", year: 2021, title: "Ten" },
      { version: "1", ref: "c", year: 2022, title: "One" },
      { version: "1.1", ref: "d", year: 2023, title: "One point one" },
      { version: "0.1", ref: "e", year: 2018, title: "First" },
      { version: "2.0", ref: "f", year: 2024, title: "Two" },
    ]);

    expect(versions("en").map(v => v.name)).toEqual(["v2.0", "v1.1", "v1", "v0.10", "v0.9", "v0.5", "v0.1"]);
  });

  it("links this version to the build's own base, and the archived ones to /v/<version>/ from the root", async () => {
    vi.stubEnv("BASE_URL", "/v/0.5/");
    vi.resetModules();

    const { versions: archived } = await import("~/lib/versions");

    expect(archived("en").map(v => v.href)).toEqual(["/v/0.5/", "/v/0.4/", "/v/0.3/", "/v/0.2/", "/v/0.1/"]);
  });
});
