import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { classes, fingerprint, h, satteri } from "~/lib/satteri";

import { setUp } from "../satteri";



describe("h", () => {
  it("builds an element, its text given as strings", () => {
    expect(h("p", { id: "a" }, ["one", { type: "text", value: "two" }])).toStrictEqual({
      type: "element",
      tagName: "p",
      properties: { id: "a" },
      children: [{ type: "text", value: "one" }, { type: "text", value: "two" }],
    });
  });

  it("leaves out the attributes left undefined, and keeps those that are falsy", () => {
    expect(h("p", { hidden: undefined, tabIndex: 0, title: "", open: false, value: null }).properties).toStrictEqual({ tabIndex: 0, title: "", open: false, value: null });
  });

  it("builds an empty element by default", () => {
    expect(h("br")).toStrictEqual({ type: "element", tagName: "br", properties: {}, children: [] });
  });
});

describe("classes", () => {
  it("reads an element's classes, given as a list or alone", () => {
    expect(classes(h("code", { className: ["a", "b"] }))).toStrictEqual(["a", "b"]);
    expect(classes(h("code", { className: "a" }))).toStrictEqual(["a"]);
  });

  it("reads none on an element without, or on anything else", () => {
    expect(classes(h("code"))).toStrictEqual([]);
    expect(classes({ type: "element", tagName: "code", properties: undefined, children: [] } as never)).toStrictEqual([]);
    expect(classes({ type: "text", value: "a" })).toStrictEqual([]);
  });
});

describe("fingerprint", () => {
  let dir: string;
  let root: URL;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "satteri-"));
    root = pathToFileURL(`${dir}/`);
    mkdirSync(join(dir, "src"));
    writeFileSync(join(dir, "src", "a.ts"), "one");
    writeFileSync(join(dir, "src", "b.ts"), "two");
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("is sixteen hex digits, the same for the same files", () => {
    const print = fingerprint(["src/a.ts", "src/b.ts"], root);

    expect(print).toMatch(/^[\da-f]{16}$/);
    expect(fingerprint(["src/a.ts", "src/b.ts"], root)).toBe(print);
  });

  it("changes with any file's content, and with their order", () => {
    const print = fingerprint(["src/a.ts", "src/b.ts"], root);

    expect(fingerprint(["src/b.ts", "src/a.ts"], root)).not.toBe(print);
    writeFileSync(join(dir, "src", "b.ts"), "three");
    expect(fingerprint(["src/a.ts", "src/b.ts"], root)).not.toBe(print);
  });

  it("reads the files from the site's folder, wherever it is run from", () => {
    vi.spyOn(process, "cwd").mockReturnValue(tmpdir());
    expect(fingerprint(["src/a.ts"], root)).toMatch(/^[\da-f]{16}$/);
    expect(() => fingerprint(["src/missing.ts"], root)).toThrow(/ENOENT/);
  });
});

describe("satteri", () => {
  const files = ["src/lib/satteri.ts"];

  it("names the integration", () => {
    expect(satteri("prose-test", { plugins: [], files }).name).toBe("prose-test");
  });

  it("adds the plugins after those already there, in order", () => {
    const options = { hastPlugins: ["before"] as unknown[] };

    setUp(satteri("prose-test", { plugins: ["a", "b"], files }), { name: "satteri", options });

    expect(options.hastPlugins).toStrictEqual(["before", "a", "b"]);
  });

  it("adds its features to those already there", () => {
    const options = { hastPlugins: [], features: { gfm: true, math: false } };

    setUp(satteri("prose-test", { plugins: [], features: { math: true }, files }), { name: "satteri", options });

    expect(options.features).toStrictEqual({ gfm: true, math: true });
  });

  it("records the fingerprint of its files, beside the other integrations'", () => {
    const options: { hastPlugins: unknown[]; fingerprints?: Record<string, string> } = { hastPlugins: [], fingerprints: { "prose-other": "abc" } };

    setUp(satteri("prose-test", { plugins: [], files }), { name: "satteri", options });

    expect(options.fingerprints).toStrictEqual({ "prose-other": "abc", "prose-test": fingerprint(files, pathToFileURL(`${process.cwd()}/`)) });
  });

  it("hands Astro's Markdown config to what else the plugins need", () => {
    const configure = vi.fn();
    const config = setUp(satteri("prose-test", { plugins: [], files, configure }), { name: "satteri", options: { hastPlugins: [] } }, { gfm: true });

    expect(configure).toHaveBeenCalledOnce();
    expect(configure).toHaveBeenCalledWith(config.markdown);
  });

  it("fails, by its name, when Markdown is no longer Sätteri's", () => {
    const message = "prose-test: Markdown is no longer rendered by Sätteri; port the plugin.";
    const configure = vi.fn();

    expect(() => setUp(satteri("prose-test", { plugins: [], files, configure }), { name: "remark", options: { hastPlugins: [] } })).toThrow(new Error(message));
    expect(() => setUp(satteri("prose-test", { plugins: [], files }), undefined)).toThrow(new Error(message));
    expect(configure).not.toHaveBeenCalled();
  });
});
