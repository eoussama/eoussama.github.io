import { Script } from "node:vm";
import { describe, expect, it } from "vitest";

import { LIST_TURN } from "~/lib/list-turn";
import source from "~/scripts/list-turn.ts?raw";



describe("the list drawer's turn into its page, as the head carries it", () => {
  it("runs in a scope of its own, as plain JavaScript a page can run as a script", () => {
    expect(LIST_TURN.startsWith("(() => {\n")).toBe(true);
    expect(LIST_TURN.endsWith("\n})();")).toBe(true);
    expect(() => new Script(LIST_TURN)).not.toThrow();
    expect(() => new Script(source)).toThrow(SyntaxError);
  });

  it("drops the export, the types and the comments", () => {
    expect(LIST_TURN).not.toMatch(/\bexport\b/);
    expect(LIST_TURN).not.toContain("/*");
    expect(LIST_TURN.split("\n").filter(line => line.startsWith("//"))).toEqual([]);
  });

  it("takes its pages from the script's data, the same on every page", () => {
    expect(LIST_TURN).toContain("document.currentScript");
    expect(LIST_TURN).not.toMatch(/\/p\/(?:projects|posts)\//);
  });
});
