import { describe, expect, it, vi } from "vitest";

import { choose, namedPages } from "~/scripts/random-pick";



const BASE = "https://eoussama.github.io/p/blog/";

describe("namedPages", () => {
  it("reads the addresses a link names", () => {
    expect(namedPages(`["/p/projects/jev/","/p/blog/rag/"]`)).toEqual(["/p/projects/jev/", "/p/blog/rag/"]);
  });

  it("keeps only the addresses among what it names", () => {
    expect(namedPages(`["/a/",1,null,"/b/",{},["/c/"],true]`)).toEqual(["/a/", "/b/"]);
  });

  it("reads none where the link names none", () => {
    expect(namedPages(undefined)).toEqual([]);
    expect(namedPages("[]")).toEqual([]);
  });

  it("reads none where what it names is not a list", () => {
    expect(namedPages(`"/a/"`)).toEqual([]);
    expect(namedPages(`{"0":"/a/"}`)).toEqual([]);
    expect(namedPages("null")).toEqual([]);
  });

  it("reads none where what it names can't be read", () => {
    expect(namedPages("")).toEqual([]);
    expect(namedPages(`["/a/",`)).toEqual([]);
  });
});

describe("choose", () => {
  it("picks the page the roll lands on", () => {
    const pages = ["/a/", "/b/", "/c/", "/d/"];

    expect(choose(pages, [], BASE, 0)).toBe("/a/");
    expect(choose(pages, [], BASE, 0.25)).toBe("/b/");
    expect(choose(pages, [], BASE, 0.74)).toBe("/c/");
    expect(choose(pages, [], BASE, 0.9999)).toBe("/d/");
  });

  it("rolls with Math.random by default", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);

    expect(choose(["/a/", "/b/", "/c/", "/d/"], [], BASE)).toBe("/c/");
  });

  it("counts a page named twice only once", () => {
    expect(choose(["/a/", "/a/", "/b/"], [], BASE, 0.5)).toBe("/b/");
    expect(choose(["/a/", "https://eoussama.github.io/a/", "/a/?from=menu#top", "/b/"], [], BASE, 0.5)).toBe("/b/");
  });

  it("reads each address as a path, a relative one from the base", () => {
    expect(choose(["rag/"], [], BASE, 0)).toBe("/p/blog/rag/");
    expect(choose(["../projects/jev/"], [], BASE, 0)).toBe("/p/projects/jev/");
    expect(choose(["https://eoussama.github.io/p/projects/"], [], BASE, 0)).toBe("/p/projects/");
  });

  it("never picks an empty address as the base itself", () => {
    expect(choose(["", "/a/"], [], BASE, 0)).toBe("/a/");
    expect(choose([""], [], BASE, 0)).toBeNull();
  });

  it("never picks a page to skip", () => {
    expect(choose(["/a/", "/b/", "/c/"], ["/a/", "/c/"], BASE, 0)).toBe("/b/");
    expect(choose(["/a/", "/b/", "/c/"], ["/a/", "/c/"], BASE, 0.9999)).toBe("/b/");
  });

  it("picks nothing with nothing left to pick from", () => {
    expect(choose([], [], BASE, 0)).toBeNull();
    expect(choose(["/a/", "/b/"], ["/a/", "/b/"], BASE, 0)).toBeNull();
  });
});
