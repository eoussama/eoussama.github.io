import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";

import csp from "~/lib/csp";



/** A page's start, up to where the policy goes. */
const HEAD = "<html><head><meta charset=\"utf-8\">";

/** The folders the tests build in, removed after each. */
const roots: string[] = [];

afterEach(async () => {
  await Promise.all(roots.splice(0).map(root => rm(root, { recursive: true, force: true })));
});

/**
 * A text's hash, as a policy names it.
 *
 * @param text - A script's or a style's text
 * @returns Its source expression
 */
function sha(text: string): string {
  return `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;
}

/**
 * The policy's <meta>, for a site that doesn't count visits.
 *
 * @param scripts - The scripts' hashes
 * @param styles - The styles' hashes
 * @returns The <meta>
 */
function meta(scripts: string[], styles: string[]): string {
  const script = ["script-src 'self'", ...scripts].join(" ");
  const style = ["style-src-elem 'self'", ...styles].join(" ");

  return `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; ${script}; style-src 'self' 'unsafe-inline'; ${style}; style-src-attr 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; frame-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'">`;
}

/**
 * Writes a build's files into a folder of their own.
 *
 * @param files - Each file's text, by its name in the build
 * @returns The folder
 */
async function fixture(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "csp-test-"));

  roots.push(root);

  for (const [name, text] of Object.entries(files)) {
    await mkdir(dirname(join(root, name)), { recursive: true });
    await writeFile(join(root, name), text);
  }

  return root;
}

/**
 * Runs the integration on a build.
 *
 * @param root - The build's folder
 * @returns What it logged
 */
async function build(root: string): Promise<unknown[]> {
  const info = vi.fn();
  const hook = csp().hooks["astro:build:done"] as unknown as (options: { dir: URL; logger: { info: (message: string) => void } }) => Promise<void>;

  await hook({ dir: pathToFileURL(root), logger: { info } });

  return info.mock.calls.map(call => call[0] as unknown);
}

/**
 * A build's files, as they are now.
 *
 * @param root - The build's folder
 * @param names - The files' names
 * @returns Each file's text, by its name
 */
async function contents(root: string, names: string[]): Promise<Record<string, string>> {
  return Object.fromEntries(await Promise.all(names.map(async name => [name, await readFile(join(root, name), "utf8")])));
}

/**
 * Runs the integration on a build of the given files.
 *
 * @param files - Each file's text, by its name
 * @returns What it logged, and the files as it left them
 */
async function run(files: Record<string, string>): Promise<{ log: unknown[]; out: Record<string, string> }> {
  const root = await fixture(files);
  const log = await build(root);

  return { log, out: await contents(root, Object.keys(files)) };
}

/**
 * Runs the integration on a build of one page, from its <meta charset> on.
 *
 * @param rest - The page after its <meta charset>
 * @returns The page, as the integration left it
 */
async function page(rest: string): Promise<string> {
  return (await run({ "index.html": HEAD + rest })).out["index.html"]!;
}

/**
 * Runs the integration on a build it must fail, and checks it changed no file.
 *
 * @param files - Each file's text, by its name
 * @returns What the failure says
 */
async function failure(files: Record<string, string>): Promise<string> {
  const root = await fixture(files);
  let message = "the build passed";

  try {
    await build(root);
  }
  catch (error) {
    message = (error as Error).message;
  }

  expect(await contents(root, Object.keys(files))).toStrictEqual(files);

  return message;
}

/**
 * The pages in a build, in the order the integration reads them.
 *
 * @param root - The build's folder
 * @returns Their names
 */
async function order(root: string): Promise<string[]> {
  return (await readdir(root, { recursive: true })).filter(file => file.endsWith(".html"));
}

describe("csp", () => {
  it("names itself", () => {
    expect(csp().name).toBe("csp");
  });

  it("writes one policy, for every page's scripts and styles, into each page after its charset", async () => {
    const index = [
      "<!DOCTYPE html>\n<html lang=\"en\"><head><meta charset=\"utf-8\">",
      "<title>Home</title><style>body{color:red}</style><script>one()</script><script type=\"module\">two()</script><script type=\"application/ld+json\">{\"a\":1}</script><script src=\"/_astro/x.js\"></script></head><body><p>Hi</p><script>one()</script></body></html>\n",
    ];
    const about = ["<html><head><meta charset=\"utf-8\">", "<style>body{color:red}</style><script>one()</script></head><body></body></html>"];
    const files = {
      "index.html": index.join(""),
      [join("about", "index.html")]: about.join(""),
      [join("list", "part.html")]: "<meta name=\"robots\" content=\"noindex\"><li>Item</li>",
      "notes.txt": "<script>evil()</script><img onerror=x>",
    };
    const { log, out } = await run(files);
    const policy = meta([sha("one()"), sha("two()")], [sha("body{color:red}")]);

    expect(out).toStrictEqual({
      "index.html": `${index[0]}${policy}${index[1]}`,
      [join("about", "index.html")]: `${about[0]}${policy}${about[1]}`,
      [join("list", "part.html")]: files[join("list", "part.html")],
      "notes.txt": files["notes.txt"],
    });
    expect(log).toStrictEqual(["Security policy written into 2 pages: 2 inline scripts, 1 styles. 1 parts of pages need none."]);
  });

  it("writes the policy after the <head> of a page with no charset, read in any case", async () => {
    const { out } = await run({
      "a.html": "<HTML><HEAD lang=\"en\"><title>x</title></HEAD></HTML>",
      "b.html": "<html></meta charset=\"utf-8\"><head></head></html>",
    });

    expect(out).toStrictEqual({
      "a.html": `<HTML><HEAD lang="en">${meta([], [])}<title>x</title></HEAD></HTML>`,
      "b.html": `<html></meta charset="utf-8"><head>${meta([], [])}</head></html>`,
    });
  });

  it("writes the policy after the charset wherever it is", async () => {
    expect((await run({ "index.html": "<html><head><meta name=\"viewport\" content=\"x\"><title>T</title><meta charset=utf-8><body>" })).out["index.html"]).toBe(`<html><head><meta name="viewport" content="x"><title>T</title><meta charset=utf-8>${meta([], [])}<body>`);
  });

  it("allows Google Analytics in a build with a measurement ID", async () => {
    const { log, out } = await run({ "index.html": "<html data-ga=\"G-ABC123\"><head><meta charset=\"utf-8\"><script>ga()</script></head></html>" });
    const policy = `default-src 'self'; script-src 'self' ${sha("ga()")} https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; style-src-elem 'self'; style-src-attr 'unsafe-inline'; img-src 'self' data: https://www.googletagmanager.com https://*.google-analytics.com; font-src 'self'; connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com; object-src 'none'; frame-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'`;

    expect(out["index.html"]).toBe(`<html data-ga="G-ABC123"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><script>ga()</script></head></html>`);
    expect(log).toStrictEqual(["Security policy written into 1 pages: 1 inline scripts, 0 styles, Google Analytics. 0 parts of pages need none."]);
  });

  it("allows no Google Analytics for anything but a measurement ID", async () => {
    const rest = "<div data-ga=\"G-abc123\"></div><div data-ga=\"XG-ABC1\"></div><div data-ga=\"G-ABC1 \"></div><div data-ga=\"G-\"></div><div data-ga></div></html data-ga=\"G-ABC1\">";
    const { log, out } = await run({ "index.html": HEAD + rest });

    expect(out["index.html"]).toBe(`${HEAD}${meta([], [])}${rest}`);
    expect(log).toStrictEqual(["Security policy written into 1 pages: 0 inline scripts, 0 styles. 0 parts of pages need none."]);
  });

  it("hashes a script or a style as the browser reads it, its line breaks as \\n, each once", async () => {
    const rest = "<script>a()\r\nb()</script><script>a()\nb()</script><script>a()\rb()</script><style>p{}\r\n</style><style>p{}\n</style>";

    expect(await page(rest)).toBe(`${HEAD}${meta([sha("a()\nb()")], [sha("p{}\n")])}${rest}`);
  });

  it("hashes every script a browser runs, by its type or language, and no data block or loaded script", async () => {
    const rest = [
      "<script>t0()</script>",
      "<script type=\"\">t1()</script>",
      "<script type=\" Module \">t2()</script>",
      "<script type=\"text/javascript ; charset=utf-8\">t3()</script>",
      "<script type=\"application/ecmascript\">t4()</script>",
      "<script type=\"text/javascript1.5\">t5()</script>",
      "<script type=\"speculationrules\">{}</script>",
      "<script type=\"importmap\">{\"imports\":{}}</script>",
      "<script language=\"JavaScript1.2\">t6()</script>",
      "<script type=\"\" language=\"vbscript\">t7()</script>",
      "<script type=\"text/x-javascript\">t8()</script>",
      "<script type=\"text/livescript\">t9()</script>",
      "<script type=\"application/ld+json\">{\"x\":1}</script>",
      "<script type=\"APPLICATION/JSON; charset=utf-8\">[1]</script>",
      "<script src=\"/a.js\">loaded()</script>",
      "<script src=\"\">empty()</script>",
    ].join("");
    const hashes = ["t0()", "t1()", "t2()", "t3()", "t4()", "t5()", "{}", "{\"imports\":{}}", "t6()", "t7()", "t8()", "t9()"].map(sha);

    expect(await page(rest)).toBe(`${HEAD}${meta(hashes, [])}${rest}`);
  });

  it("loads scripts from the site itself", async () => {
    const rest = "<script src=\"/a.js\"></script><script src=\"a.js\"></script><script src=\"./b.js?x=1\"></script><script src=\" /c.js \"></script><script src=\"/d.js\" src=\"https://example.com/e.js\"></script>";

    expect(await page(rest)).toBe(`${HEAD}${meta([], [])}${rest}`);
  });

  it("reads tags past comments, declarations and text that only looks like markup", async () => {
    const rest = [
      "<!-- <script>c1()</script> -->",
      "<!-- -- > <script>c2()</script> -->",
      "<!DOCTYPE <script>c3()</script>",
      "<?php <script>c4()</script>",
      "</ <script>c5()</script>",
      "</3 <script>c6()</script>",
      "<textarea><script>c7()</script></textarea>",
      "<title><script>c8()</script></title>",
      "a < b <3",
      "<script>s = \"</scripts><style>x</style>\";</script>",
      "<SCRIPT>upper()</SCRIPT >",
      "<script>split()</script\n>",
    ].join("");

    expect(await page(rest)).toBe(`${HEAD}${meta([sha("s = \"</scripts><style>x</style>\";"), sha("upper()"), sha("split()")], [])}${rest}`);
  });

  it("reads the tags right after a comment that ends early", async () => {
    const rest = "<!--><script>a()</script><!---><script>b()</script><!-- x --!><script>c()</script><!-- y --><script>d()</script>";

    expect(await page(rest)).toBe(`${HEAD}${meta(["a()", "b()", "c()", "d()"].map(sha), [])}${rest}`);
  });

  it("reads nothing more after a comment, a declaration, a text element or plain text that doesn't end", async () => {
    for (const rest of ["<!-- <script>a()</script>", "<!DOCTYPE html <img onerror=x", "</", "<", "<textarea><script>a()</script>", "<plaintext><script>a()</script></plaintext><script>b()</script>"]) {
      expect(await page(rest)).toBe(`${HEAD}${meta([], [])}${rest}`);
    }
  });

  it("hashes a script with no end to the end of the page", async () => {
    expect(await page("<script>a()</scriptx>")).toBe(`${HEAD}${meta([sha("a()</scriptx>")], [])}<script>a()</scriptx>`);
  });

  it("finds no handler where the browser sees none", async () => {
    const rest = [
      "<div on=\"x\" data-onclick=\"x\" title=\"javascript:x\"></div>",
      "<a title=\"onclick=x\" href=\"/javascript:x\">a</a>",
      "<a href=\"javascript-guide.html\">b</a>",
      "<a href=\"&foo;javascript:x\">c</a>",
      "<a href=\"&#1114112;javascript:x\">d</a>",
      ...["amp", "lt", "gt", "quot", "apos", "nbsp", "lpar", "rpar"].map(name => `<a href="&${name};javascript:x">${name}</a>`),
      "<a href=>e</a>",
      "</div onclick=\"x\">",
      "<div =onclick=x></div>",
      ...["script", "style", "textarea", "title", "xmp", "iframe", "noembed", "noframes"].map(name => `<${name}><img onerror=x></${name}>`),
    ].join("");

    expect(await page(rest)).toBe(`${HEAD}${meta([sha("<img onerror=x>")], [sha("<img onerror=x>")])}${rest}`);
  });

  it("fails a page that runs script from an attribute", async () => {
    const tags = [
      "<img src=\"x.png\" onerror=\"alert(1)\">",
      "<img/onerror=alert(1)>",
      "<a href=\"x\"onclick=y>",
      "<img src=x onerror = \"y\">",
      "<IMG SRC=x ONERROR=y>",
      "<a title='a>b' onclick=x>",
      "<input disabled onfocus=x>",
      "<a b/onclick=x>",
      "<a onclick>",
      "<br/onload=x/>",
      "<a href=\"javascript:alert(1)\">",
      "<a href=javascript:x>",
      "<a href='JAVASCRIPT:x'>",
      "<a href=\"&#106;avascript&colon;x\">",
      "<a href=\"&#x6A;avascript&COLON;x\">",
      "<a href=\"&#X6a;avascript:x\">",
      "<a href=\"&#106avascript:x\">",
      "<a href=\"java&#9;script:x\">",
      "<a href=\"java&Tab;script&NewLine;:x\">",
      "<a href=\" \u0001javascript:x\">",
      "<a href=\"java\u007Fscript:x\">",
      "<form action=\"javascript:x\">",
      "<button formaction=\"javascript:x\">",
      "<a xlink:href=\"javascript:x\">",
      "<video poster=\"javascript:x\">",
      "<object data=\"javascript:x\">",
      "<script src=\"javascript:x\">",
    ];

    for (const tag of tags) {
      expect(await failure({ "index.html": `${HEAD}<p>${tag}</p>` })).toBe(`index.html runs script from an attribute, which the security policy blocks: ${tag}`);
    }

    const long = `<a href="javascript:x" title="${"y".repeat(300)}">`;

    expect(await failure({ "index.html": `${HEAD}${long}` })).toBe(`index.html runs script from an attribute, which the security policy blocks: ${long.slice(0, 200)}`);
  });

  it("fails a page with a script of a type no browser runs and no known data", async () => {
    expect(await failure({ "index.html": `${HEAD}<script type=" Text/Plain; x=1 ">x</script>` })).toBe("index.html has a script of type \"text/plain; x=1\", which is neither one a browser runs nor a known data block (DATA in src/lib/csp.ts), so the security policy cannot say whether it runs: <script type=\" Text/Plain; x=1 \">");
    expect(await failure({ "index.html": `${HEAD}<script language="vbscript">x</script>` })).toBe("index.html has a script of type \"text/vbscript\", which is neither one a browser runs nor a known data block (DATA in src/lib/csp.ts), so the security policy cannot say whether it runs: <script language=\"vbscript\">");

    const long = `<script type="x" data-long="${"y".repeat(300)}">`;

    expect(await failure({ "index.html": `${HEAD}${long}x</script>` })).toBe(`index.html has a script of type "x", which is neither one a browser runs nor a known data block (DATA in src/lib/csp.ts), so the security policy cannot say whether it runs: ${long.slice(0, 200)}`);
  });

  it("fails a page with a script the browser would read past its end", async () => {
    for (const text of ["a = \"<!--\"; b = \"<SCRIPT\";", "<!--\n<script", `<!--<script${"x".repeat(300)}`]) {
      expect(await failure({ "index.html": `${HEAD}<script>${text}</script>` })).toBe(`index.html has a script with "<!--" and "<script" in it, which the browser reads past its end tag: ${text.slice(0, 200)}`);
    }

    expect(await page("<script>a = \"<script\"; b = \"<!--\";</script>")).toBe(`${HEAD}${meta([sha("a = \"<script\"; b = \"<!--\";")], [])}<script>a = "<script"; b = "<!--";</script>`);
  });

  it("fails a page that loads a script from somewhere else", async () => {
    for (const src of ["https://cdn.example.com/a.js", "//cdn.example.com/a.js", "data:text/javascript,x()", "http://[", `https://cdn.example.com/${"a".repeat(300)}`]) {
      expect(await failure({ "index.html": `${HEAD}<script src="${src}"></script>` })).toBe(`index.html loads a script from somewhere else, which the security policy blocks: ${src.slice(0, 200)}`);
    }

    expect(await failure({ "index.html": `${HEAD}<script src="https://example.com/e.js" src="/d.js"></script>` })).toBe("index.html loads a script from somewhere else, which the security policy blocks: https://example.com/e.js");
  });

  it("fails a page it can't read as tags", async () => {
    const cases = [
      ["<div class=\"a\"", "index.html has a tag that never ends: <div class=\"a\""],
      ["<div", "index.html has a tag that never ends: <div"],
      ["</div", "index.html has a tag that never ends: </div"],
      ["<a href=x", "index.html has a tag that never ends: <a href=x"],
      ["<a href= ", "index.html has a tag that never ends: <a href= "],
      ["<div title=\"abc>def</div>", "index.html has a quote that never ends: <div title=\"abc>def</div>"],
      ["<div title='abc>", "index.html has a quote that never ends: <div title='abc>"],
      [`<div title="${"x".repeat(100)}"`, `index.html has a tag that never ends: <div title="${"x".repeat(68)}`],
      [`<div title="${"x".repeat(100)}`, `index.html has a quote that never ends: <div title="${"x".repeat(68)}`],
    ];

    for (const [rest, message] of cases) {
      expect(await failure({ "index.html": `<p>${rest}` })).toBe(message);
    }
  });

  describe("limits the scripts and styles the pages carry", () => {
    const scripts = Array.from({ length: 17 }, (_, i) => `<script>s${i}()</script>`);
    const styles = Array.from({ length: 5 }, (_, i) => `<style>p${i}{}</style>`);

    it("to 16 scripts and 4 styles", async () => {
      const rest = scripts.slice(0, 16).join("") + styles.slice(0, 4).join("");
      const { log, out } = await run({ "index.html": HEAD + rest });

      expect(out["index.html"]).toBe(`${HEAD}${meta(scripts.slice(0, 16).map((_, i) => sha(`s${i}()`)), styles.slice(0, 4).map((_, i) => sha(`p${i}{}`)))}${rest}`);
      expect(log).toStrictEqual(["Security policy written into 1 pages: 16 inline scripts, 4 styles. 0 parts of pages need none."]);
    });

    it("failing a build with 17 scripts, listing each with the page it is first in", async () => {
      const files = { "a.html": HEAD + scripts.join(""), "b.html": `${HEAD}<script>s0()</script>` };
      const root = await fixture(files);
      const first = (await order(root))[0];

      await expect(build(root)).rejects.toThrow(new Error([
        "The pages carry 17 different inline scripts, more than the 16 the security policy allows (MAX_SCRIPTS in src/lib/csp.ts). Usually one script's text changes from page to page: it should take its values from data-* attributes instead (see Base.astro). Raise the limit only for a script that really is new:",
        ...scripts.map((_, i) => `  ${sha(`s${i}()`)} (first in ${i ? "a.html" : first})`),
      ].join("\n")));
      expect(await contents(root, Object.keys(files))).toStrictEqual(files);
    });

    it("failing a build with 5 styles, listing each with the page it is first in", async () => {
      const files = { "a.html": HEAD + styles.join(""), "b.html": `${HEAD}<style>p0{}</style>` };
      const root = await fixture(files);
      const first = (await order(root))[0];

      await expect(build(root)).rejects.toThrow(new Error([
        "The pages carry 5 different <style> elements, more than the 4 the security policy allows (MAX_STYLES in src/lib/csp.ts). Usually one style's text changes from page to page, or the CSS is no longer inlined (astro.config.ts):",
        ...styles.map((_, i) => `  ${sha(`p${i}{}`)} (first in ${i ? "a.html" : first})`),
      ].join("\n")));
      expect(await contents(root, Object.keys(files))).toStrictEqual(files);
    });
  });

  describe("fails a page where the policy can't go first", () => {
    it("before it writes the policy into any page", async () => {
      const root = await fixture({ "a.html": `${HEAD}<p>a</p>`, "b.html": `${HEAD}<p>b</p>`, "c.html": `${HEAD}<p>c</p>` });
      // The page read last can't take the policy, so every other one comes before it.
      const last = (await order(root)).at(-1)!;

      await writeFile(join(root, last), "<html><body></body></html>");

      const before = await contents(root, ["a.html", "b.html", "c.html"]);

      await expect(build(root)).rejects.toThrow(new Error(`${last} has no <head> for the security policy.`));
      expect(await contents(root, ["a.html", "b.html", "c.html"])).toStrictEqual(before);
    });

    it("with no <head>", async () => {
      for (const html of ["<html><body></body></html>", "<html></head></html>"]) {
        expect(await failure({ "index.html": html })).toBe("index.html has no <head> for the security policy.");
      }
    });

    it("with a policy of its own, anywhere", async () => {
      for (const rest of ["<meta http-equiv=\"Content-Security-Policy\" content=\"x\">", "</head><body><p>x</p><meta http-equiv=\" CONTENT-SECURITY-POLICY \" content=\"x\">"]) {
        expect(await failure({ "index.html": HEAD + rest })).toBe("index.html loads something, or has a policy, ahead of where the security policy goes.");
      }
    });

    it("with a script, a stylesheet or a style ahead of it", async () => {
      for (const html of ["<html><script>x()</script><head><meta charset=\"utf-8\">", "<html><head><link rel=\"stylesheet\" href=\"/a.css\"><meta charset=\"utf-8\">", "<html><head><style>p{}</style><meta charset=\"utf-8\">", "<html><script src=\"/a.js\"></script><head>"]) {
        expect(await failure({ "index.html": html })).toBe("index.html loads something, or has a policy, ahead of where the security policy goes.");
      }
    });

    it("but not with only end tags, other tags, or the words of a policy ahead of it, or a script right after it", async () => {
      const html = "<html></script></style></link><head><title>T</title><code>&lt;meta http-equiv=\"Content-Security-Policy\"&gt;</code></meta http-equiv=\"content-security-policy\"><meta charset=\"utf-8\">";

      expect((await run({ "index.html": `${html}<script>x()</script>` })).out["index.html"]).toBe(`${html}${meta([sha("x()")], [])}<script>x()</script>`);
    });
  });

  describe("parts of pages", () => {
    const NOINDEX = "<meta name=\"robots\" content=\"noindex\">";

    it("passes a part that runs and loads nothing and keeps out of search, as it is", async () => {
      const files = {
        [join("list", "a.html")]: `${NOINDEX}<ul><li>x</li></ul>`,
        "b.html": "<meta name=\" ROBOTS \" content=\"NOINDEX, follow\"><p>x</p></html></form>",
        "c.html": `<link rel=" Canonical " href="/x">${NOINDEX}<meta http-equiv=" REFRESH " content=" 0 ; url = /new/ "><meta http-equiv="refresh">`,
        "d.html": "<!doctype html><title>Redirecting to: /new/</title><meta http-equiv=\"refresh\" content=\"0;url=/new/\"><meta name=\"robots\" content=\"noindex\"><link rel=\"canonical\" href=\"https://ouss.es/new/\"><body><a href=\"/new/\">Redirecting from <code>/old/</code> to <code>/new/</code></a></body>",
      };
      const { log, out } = await run(files);

      expect(out).toStrictEqual(files);
      expect(log).toStrictEqual(["Security policy written into 0 pages: 0 inline scripts, 0 styles. 4 parts of pages need none."]);
    });

    it("fails a part with anything in it that runs or loads", async () => {
      const tags = [
        "<script>",
        "<style>",
        "<link rel=\"stylesheet\" href=\"/a.css\">",
        "<link href=\"/a.css\">",
        "<base href=\"/\">",
        "<iframe src=\"/x\">",
        "<frame src=\"/x\">",
        "<object data=\"/x\">",
        "<embed src=\"/x\">",
        "<form action=\"/x\">",
        "<meta http-equiv=\"content-type\" content=\"text/html\">",
        "<meta http-equiv=\" Refresh \" content=\"0; url=https://example.com/\">",
        "<meta http-equiv=\"refresh\" content=\"5;URL=//example.com\">",
        "<meta http-equiv=\"refresh\" content=\"10; url=https://example.com/\">",
        `<link rel="stylesheet" href="${"x".repeat(300)}">`,
      ];

      for (const tag of tags) {
        expect(await failure({ "part.html": `${NOINDEX}<p>x</p>${tag}` })).toBe(`part.html is a part of a page (it has no <html>), which carries no security policy, so nothing in it may run or load: ${tag.slice(0, 200)}`);
      }
    });

    it("fails a part that doesn't keep out of search", async () => {
      const metas = ["", "<meta name=\"robots\" content=\"noindexed\">", "<meta name=\"robots\" content=\"index, follow\">", "<meta name=\"googlebot\" content=\"noindex\">", "<meta name=\"robots\">", "<meta content=\"noindex\">", "</meta name=\"robots\" content=\"noindex\">"];

      for (const tag of metas) {
        expect(await failure({ "part.html": `${tag}<p>x</p>` })).toBe("part.html has no <html>, as only a part of a page has, but no <meta name=\"robots\" content=\"noindex\">, which every part has: a page that lost its <html>?");
      }
    });

    it("fails a part that runs script from an attribute", async () => {
      expect(await failure({ "part.html": `${NOINDEX}<img src=x onerror=y>` })).toBe("part.html runs script from an attribute, which the security policy blocks: <img src=x onerror=y>");
    });
  });
});
