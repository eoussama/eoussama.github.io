import ts from "typescript";



/**
 * One of the site's scripts as one a page carries in its head (Base.astro): plain
 * JavaScript, without its comments, indents or blank lines (none of them has text
 * running over lines for that to change), in a scope of its own. A script of the page's
 * own runs as soon as it is read; one fetched as a module would wait for all of the
 * page. It reads the same on every page, so the security policy allows it by one hash
 * (lib/csp.ts), and takes whatever differs from page to page from data-* attributes.
 *
 * @param source - The script, written as a module only for its types (`export {};`)
 * @returns It, to run as it is read
 */
export function inlineScript(source: string): string {
  return `(() => {\n${ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, removeComments: true },
  }).outputText.replace(/^export \{\};\s*$/m, "").replace(/^\s+/gm, "").trim()}\n})();`;
}
