import type { Node } from "./satteri";

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

import proseCharts from "~/lib/prose-charts";
import proseMath from "~/lib/prose-math";

import { pluginsOf, textContent } from "./satteri";



/*
 * The posts themselves, as they are in src/content, held to what the site promises of
 * them: a post about a project names it and links to it, its links within the site lead
 * somewhere, it links only to posts written before it, and its charts and formulas read.
 * The unit tests use made-up content; this one reads the real thing.
 */

type Front = { title: string; date: Date; projects?: string[]; draft?: boolean };

const CONTENT = join(import.meta.dirname, "..", "src", "content");

/**
 * A Markdown file's frontmatter and body.
 *
 * @param file - The file's path
 * @returns Both
 */
function read(file: string): { front: Front; body: string } {
  const [, yaml, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(readFileSync(file, "utf8").replace(/\r\n/g, "\n"))!;

  return { front: parse(yaml!) as Front, body: body! };
}

/**
 * A post's text with its code left out, as fenced blocks or inline: what's in code is
 * shown as it is, never read as a link or as math.
 *
 * @param body - The post's Markdown
 * @returns The rest
 */
function prose(body: string): string {
  return body.replace(/^```[^\n]*\n[\s\S]*?^```$/gm, "").replace(/`[^`\n]*`/g, "");
}

const projects = new Map(readdirSync(join(CONTENT, "projects")).map((file) => {
  const yaml = parse(readFileSync(join(CONTENT, "projects", file), "utf8")) as { draft?: boolean };

  return [file.replace(/\.yaml$/, ""), { draft: yaml.draft === true }];
}));

const posts = readdirSync(join(CONTENT, "posts")).flatMap(slug => readdirSync(join(CONTENT, "posts", slug)).map((file) => {
  const { front, body } = read(join(CONTENT, "posts", slug, file));

  return { slug, lang: file.replace(/\.md$/, ""), front, body };
}));

const dates = new Map(posts.filter(post => post.lang === "en").map(post => [post.slug, new Date(post.front.date)]));

// The chart and math plugins, as the site's Markdown processor runs them.
const [chart] = pluginsOf(proseCharts());
const [math] = pluginsOf(proseMath());

/**
 * Hands a plugin a block of code, as Sätteri gives it one.
 *
 * @param language - The block's language
 * @param value - Its text
 * @returns The block, a <pre> around a <code>
 */
function block(language: string, value: string): Node {
  const code = { type: "element", tagName: "code", properties: { className: [`language-${language}`, "math-display"] }, children: [{ type: "text", value }] };

  return { type: "element", tagName: "pre", properties: {}, children: [code] };
}

describe.each(posts.map(post => [`${post.slug}/${post.lang}`, post] as const))("the post %s", (_, post) => {
  const text = prose(post.body);

  it("names only projects the site shows", () => {
    for (const id of post.front.projects ?? []) {
      expect(projects.get(id), `${id} is a project`).toEqual({ draft: false });
    }
  });

  it("links to each project it is about", () => {
    for (const id of post.front.projects ?? []) {
      expect(text, `a link to ${id}`).toContain(`](../../projects/${id}/)`);
    }
  });

  it("links within the site only to pages there are", () => {
    for (const [, kind, id] of text.matchAll(/\]\((?:\.\.\/)+(posts|projects)?\/?([\w-]+)\/\)/g)) {
      if (kind === "projects") {
        expect(projects.get(id!), `the project ${id}`).toEqual({ draft: false });
      }
      else {
        expect(dates.has(id!), `the post ${id}`).toBe(true);
      }
    }
  });

  it("links only to posts written before it", () => {
    for (const [, slug] of text.matchAll(/\]\(\.\.\/([\w-]+)\/\)/g)) {
      expect(dates.get(slug!)!.getTime(), `${slug} came first`).toBeLessThan(new Date(post.front.date).getTime());
    }
  });

  it("has charts that read", () => {
    for (const [, data] of post.body.matchAll(/^```chart\n([\s\S]*?)^```$/gm)) {
      expect(() => chart!.element.visit(block("chart", data!), { textContent })).not.toThrow();
    }
  });

  it("has formulas that read", () => {
    const blocks = [...text.matchAll(/^\$\$\n([\s\S]*?)\n\$\$$/gm)].map(match => match[1]!);
    const inline = [...text.replace(/^\$\$\n[\s\S]*?\n\$\$$/gm, "").matchAll(/\$\$(.+?)\$\$/g)].map(match => match[1]!);

    for (const tex of [...blocks, ...inline]) {
      expect(() => math!.element.visit(block("math", tex), { textContent }), tex).not.toThrow();
    }
  });
});

describe("the posts", () => {
  it("are all here, each in English at least", () => {
    expect(dates.size).toBeGreaterThan(20);
    expect(new Set(posts.map(post => post.slug)).size).toBe(dates.size);
  });

  it("each have a title and a date", () => {
    for (const post of posts) {
      expect(post.front.title, post.slug).toBeTruthy();
      expect(Number.isNaN(new Date(post.front.date).getTime()), post.slug).toBe(false);
    }
  });
});
