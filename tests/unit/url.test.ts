import { describe, expect, it, vi } from "vitest";

import { localized, url } from "~/lib/url";



/**
 * The module afresh, for a site built under another base.
 *
 * @param base - The base the site is built for
 * @returns The module, reading that base
 */
async function under(base: string) {
  vi.stubEnv("BASE_URL", base);
  vi.resetModules();

  return import("~/lib/url");
}

describe("url", () => {
  it("puts the home page at the site's root", () => {
    expect(url()).toBe("/");
    expect(url("")).toBe("/");
  });

  it("puts a path under the site's root, its own slashes kept", () => {
    expect(url("p/blog/")).toBe("/p/blog/");
    expect(url("p/fr/blog/post/")).toBe("/p/fr/blog/post/");
  });

  it("drops every slash a path starts with, and only those", () => {
    expect(url("/p/")).toBe("/p/");
    expect(url("///p/x/")).toBe("/p/x/");
  });

  it("puts a path under the archive's base, with or without the base's last slash", async () => {
    const bare = await under("/v/0.5");

    expect(bare.url()).toBe("/v/0.5/");
    expect(bare.url("p/blog/")).toBe("/v/0.5/p/blog/");

    const slashed = await under("/v/0.5/");

    expect(slashed.url()).toBe("/v/0.5/");
    expect(slashed.url("/p/blog/")).toBe("/v/0.5/p/blog/");
  });
});

describe("localized", () => {
  it("puts the English home page at the root", () => {
    expect(localized("en")).toBe("/");
    expect(localized("en", "")).toBe("/");
  });

  it("puts every other English page under /p/", () => {
    expect(localized("en", "blog/")).toBe("/p/blog/");
    expect(localized("en", "projects/jev/")).toBe("/p/projects/jev/");
  });

  it("puts every other language under /p/ and its code, its home page included", () => {
    expect(localized("fr")).toBe("/p/fr/");
    expect(localized("ja", "blog/")).toBe("/p/ja/blog/");
    expect(localized("ary", "projects/jev/")).toBe("/p/ary/projects/jev/");
  });

  it("sends the English 404 to the root's 404.html, and no other page", () => {
    expect(localized("en", "404/")).toBe("/404.html");
    expect(localized("en", "404")).toBe("/p/404");
    expect(localized("fr", "404/")).toBe("/p/fr/404/");
  });

  it("puts every language's pages under the archive's base", async () => {
    const archive = await under("/v/0.5");

    expect(archive.localized("en")).toBe("/v/0.5/");
    expect(archive.localized("en", "blog/")).toBe("/v/0.5/p/blog/");
    expect(archive.localized("en", "404/")).toBe("/v/0.5/404.html");
    expect(archive.localized("ar", "blog/")).toBe("/v/0.5/p/ar/blog/");
  });
});
