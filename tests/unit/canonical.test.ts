import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";

import { beforeEach, describe, expect, it, vi } from "vitest";



const { existsSync, files, readFileSync } = vi.hoisted(() => {
  const files = new Map<string, string>();

  return {
    files,
    existsSync: vi.fn((file: string) => files.has(file)),
    readFileSync: vi.fn((file: string) => {
      const text = files.get(file);

      if (text === undefined) {
        throw new Error(`ENOENT: ${file}`);
      }

      return text;
    }),
  };
});

vi.mock("node:fs", () => ({ existsSync, readFileSync }));

/** Where the site is run from, as far as the module can tell: a folder that is never made. */
const ROOT = join(tmpdir(), "canonical-fixture");

/**
 * A file's path in the content folder.
 *
 * @param parts - Its path inside src/content
 * @returns The full path
 */
function at(...parts: string[]): string {
  return join(ROOT, "src", "content", ...parts);
}

/**
 * Puts a file in the content folder.
 *
 * @param parts - Its path inside src/content
 * @param text - What it holds
 */
function write(parts: string[], text = ""): void {
  files.set(at(...parts), text);
}

let canonicalLang: typeof import("~/lib/canonical").canonicalLang;

beforeEach(async () => {
  files.clear();
  vi.spyOn(process, "cwd").mockReturnValue(ROOT);
  vi.resetModules();
  ({ canonicalLang } = await import("~/lib/canonical"));
});

describe("canonicalLang", () => {
  it("keeps an English page English, without looking at the content folder", () => {
    expect(canonicalLang("posts/hello/", "en")).toBe("en");
    expect(canonicalLang("projects/dx/", "en")).toBe("en");
    expect(canonicalLang("cv/", "en")).toBe("en");
    expect(canonicalLang("", "en")).toBe("en");
    expect(existsSync).not.toHaveBeenCalled();
  });

  it("keeps a post in a language it was written in", () => {
    write(["posts", "hello", "fr.md"]);

    expect(canonicalLang("posts/hello/", "fr")).toBe("fr");
    expect(existsSync.mock.calls).toEqual([[at("posts", "hello", "fr.md")]]);
  });

  it("points a post with no text in the page's language at the English one", () => {
    write(["posts", "hello", "en.md"]);
    write(["posts", "other", "ja.md"]);

    expect(canonicalLang("posts/hello/", "ja")).toBe("en");
  });

  it("reads only a post's own page as the post", () => {
    expect(canonicalLang("posts/hello/2/", "ja")).toBe("ja");
    expect(canonicalLang("posts/hello", "ja")).toBe("ja");
    expect(canonicalLang("old/posts/hello/", "ja")).toBe("ja");
    expect(existsSync).not.toHaveBeenCalled();
  });

  it("points a project whose story is in English only at the English page", () => {
    write(["stories", "dx", "en.md"]);

    expect(canonicalLang("projects/dx/", "fr")).toBe("en");
  });

  it("points a project at the English page when its story is in English only, even with a lead in the language", () => {
    write(["stories", "dx", "en.md"]);
    write(["projects", "dx.yaml"], "name: dx\nlong:\n  en: The lead.\n  fr: L'introduction.\n");

    expect(canonicalLang("projects/dx/", "fr")).toBe("en");
  });

  it("keeps a project whose story is in the language too, its lead being so", () => {
    write(["stories", "dx", "en.md"]);
    write(["stories", "dx", "fr.md"]);
    write(["projects", "dx.yaml"], "name: dx\nlong:\n  en: The lead.\n  fr: L'introduction.\n");

    expect(canonicalLang("projects/dx/", "fr")).toBe("fr");
  });

  it("doesn't look for a story in the language when there is none in English", () => {
    write(["stories", "dx", "fr.md"]);

    expect(canonicalLang("projects/dx/", "fr")).toBe("fr");
    expect(existsSync.mock.calls).toEqual([[at("stories", "dx", "en.md")], [at("projects", "dx.yaml")]]);
  });

  it("keeps a project with no file of its own", () => {
    expect(canonicalLang("projects/dx/", "fr")).toBe("fr");
    expect(readFileSync).not.toHaveBeenCalled();
  });

  it("keeps a project whose file is empty, as it has no lead", () => {
    write(["projects", "dx.yaml"], "");

    expect(canonicalLang("projects/dx/", "fr")).toBe("fr");
  });

  it("keeps a project with no lead of its own, its blurb being translated", () => {
    write(["projects", "dx.yaml"], "name: dx\nblurb:\n  en: A tool.\n  fr: Un outil.\n");

    expect(canonicalLang("projects/dx/", "ja")).toBe("ja");
    expect(readFileSync.mock.calls).toEqual([[at("projects", "dx.yaml"), "utf8"]]);
  });

  it("points a project whose lead isn't in the language at the English page", () => {
    write(["projects", "dx.yaml"], "name: dx\nlong:\n  en: The lead.\n  fr: L'introduction.\nblurb:\n  en: A tool.\n  ja: 道具。\n");

    expect(canonicalLang("projects/dx/", "fr")).toBe("fr");
    expect(canonicalLang("projects/dx/", "ja")).toBe("en");
  });

  it("finds a language only as a key of the lead", () => {
    write(["projects", "dx.yaml"], "long:\n  en: \"Not in\n    es: this one\"\n");

    expect(canonicalLang("projects/dx/", "es")).toBe("en");
  });

  it("tells one language's code from another's that starts the same", () => {
    write(["projects", "dx.yaml"], "name: dx\nlong:\n  en: The lead.\n  ary: الدارجة\n");

    expect(canonicalLang("projects/dx/", "ary")).toBe("ary");
    expect(canonicalLang("projects/dx/", "ar")).toBe("en");
  });

  it("reads a lead however its YAML writes it: Windows' line ends, a comment, on one line", () => {
    for (const text of [
      "name: dx\r\nlong:\r\n  en: The lead.\r\n  it: L'introduzione.\r\n",
      "long: # Both.\n  en: The lead.\n  it: L'introduzione.\n",
      "long: { en: The lead., it: L'introduzione. }\n",
    ]) {
      write(["projects", "dx.yaml"], text);

      expect(canonicalLang("projects/dx/", "it"), text).toBe("it");
      expect(canonicalLang("projects/dx/", "fr"), text).toBe("en");
    }
  });

  it("reads only a project's own page as the project", () => {
    write(["stories", "dx", "en.md"]);

    expect(canonicalLang("projects/dx/story/", "fr")).toBe("fr");
    expect(canonicalLang("projects/dx", "fr")).toBe("fr");
    expect(canonicalLang("old/projects/dx/", "fr")).toBe("fr");
  });

  it("keeps one of the site's pages in a language it was written in", () => {
    write(["pages", "cv", "en.md"]);
    write(["pages", "cv", "fr.md"]);

    expect(canonicalLang("cv/", "fr")).toBe("fr");
  });

  it("points one of the site's pages with no text in the language at the English one", () => {
    write(["pages", "cv", "en.md"]);

    expect(canonicalLang("cv/", "ja")).toBe("en");
  });

  it("keeps any other page in its own language", () => {
    write(["pages", "cv", "en.md"]);

    expect(canonicalLang("now/", "fr")).toBe("fr");
    expect(canonicalLang("projects/", "fr")).toBe("fr");
    expect(canonicalLang("", "fr")).toBe("fr");
    expect(canonicalLang("p/cv/", "fr")).toBe("fr");
    expect(existsSync.mock.calls).toEqual([[at("pages", "now", "en.md")], [at("pages", "projects", "en.md")]]);
  });

  it("looks a file up once, whether it is there or not", () => {
    write(["posts", "hello", "fr.md"]);

    expect(canonicalLang("posts/hello/", "fr")).toBe("fr");
    expect(canonicalLang("posts/hello/", "ja")).toBe("en");

    files.clear();
    write(["posts", "hello", "ja.md"]);

    expect(canonicalLang("posts/hello/", "fr")).toBe("fr");
    expect(canonicalLang("posts/hello/", "ja")).toBe("en");
    expect(existsSync).toHaveBeenCalledTimes(2);
  });

  it("reads a project's file again each time", () => {
    write(["projects", "dx.yaml"], "long:\n  en: The lead.\n");

    expect(canonicalLang("projects/dx/", "fr")).toBe("en");

    write(["projects", "dx.yaml"], "long:\n  en: The lead.\n  fr: L'introduction.\n");

    expect(canonicalLang("projects/dx/", "fr")).toBe("fr");
    expect(readFileSync).toHaveBeenCalledTimes(2);
  });
});
