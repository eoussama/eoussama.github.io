import { Script } from "node:vm";
import { describe, expect, it } from "vitest";

import { REVEAL } from "~/lib/reveal";
import source from "~/scripts/reveal.ts?raw";



const LINES = REVEAL.split("\n");

describe("the reveal script", () => {
  it("runs the entrance in a scope of its own", () => {
    expect(REVEAL.startsWith("(() => {\nconst root = document.documentElement;\n")).toBe(true);
    expect(REVEAL.endsWith("\ndocument.addEventListener(\"readystatechange\", look);\n}\n})();")).toBe(true);
  });

  it("is plain JavaScript a page can run as a script, not a module", () => {
    expect(() => new Script(REVEAL)).not.toThrow();
    expect(() => new Script(source)).toThrow(SyntaxError);
  });

  it("drops the export that makes the entrance a module", () => {
    expect(source.trimEnd().endsWith("export {};")).toBe(true);
    expect(REVEAL).not.toContain("export");
  });

  it("drops the types", () => {
    expect(source).toContain("type Fit = ");
    expect(REVEAL).not.toContain("type Fit");
    expect(REVEAL).not.toContain(": HTMLElement");
  });

  it("drops the comments", () => {
    expect(source).toContain("/*");
    expect(REVEAL).not.toContain("/*");
    expect(REVEAL).not.toContain("//");
  });

  it("drops the indents and the blank lines", () => {
    expect(LINES.filter(line => line.trim() === "")).toEqual([]);
    expect(LINES.filter(line => line !== line.trimStart())).toEqual([]);
    expect(LINES.length).toBeLessThan(source.split("\n").length);
  });

  it("keeps the newer syntax the script is written in", () => {
    expect(REVEAL).toContain("?.");
    expect(REVEAL).toContain("??");
    expect(REVEAL).not.toMatch(/\bvar\b/);
  });
});
