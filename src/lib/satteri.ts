import type { AstroIntegration } from "astro";

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";



/*
 * What the site's Markdown plugins share (prose-links.ts, prose-math.ts,
 * prose-charts.ts). Astro renders Markdown with Sätteri, whose plugins visit the HTML
 * tree's elements by tag and may hand back another node in an element's place; each
 * plugin joins Astro's Markdown processor through an integration of its own.
 *
 * Astro keeps each post's rendered HTML until the post or the site's config changes,
 * and a plugin's code is no part of the config it compares: a plugin edited would leave
 * the posts as the old code rendered them. So each integration records a fingerprint of
 * the files its output depends on in the processor's options, which the config
 * comparison does read.
 */

export type Text = { type: "text"; value: string };
export type Element = { type: "element"; tagName: string; properties: Record<string, unknown>; children: Node[] };
/** HTML put in the page as it is, such as KaTeX's MathML. */
export type Raw = { type: "raw"; value: string };
export type Node = Text | Element | Raw | { type: string };

type Processor = {
  name: string;
  options: { hastPlugins: unknown[]; features?: Record<string, unknown>; fingerprints?: Record<string, string> };
};

/**
 * Builds an element.
 *
 * @param tagName - Its tag
 * @param properties - Its attributes, those left undefined left out
 * @param children - What it holds, text as strings
 * @returns The element
 */
export function h(tagName: string, properties: Record<string, unknown> = {}, children: (Node | string)[] = []): Element {
  return {
    type: "element",
    tagName,
    properties: Object.fromEntries(Object.entries(properties).filter(([, value]) => value !== undefined)),
    children: children.map(child => typeof child === "string" ? { type: "text", value: child } : child),
  };
}

/**
 * An element's classes; none for anything else.
 *
 * @param node - The node
 * @returns Its class names
 */
export function classes(node: Node): string[] {
  return node.type === "element" ? [(node as Element).properties?.className ?? []].flat() as string[] : [];
}

/**
 * A short fingerprint of some of the site's files.
 *
 * @param files - Their paths, from the site's folder
 * @param root - The site's folder, as Astro gives it
 * @returns The fingerprint
 */
export function fingerprint(files: string[], root: URL): string {
  const hash = createHash("sha256");

  files.forEach(file => hash.update(readFileSync(new URL(file, root))));

  return hash.digest("hex").slice(0, 16);
}

/**
 * An integration that adds plugins to Astro's Markdown processor, and Markdown features
 * for them to read.
 *
 * @param name - The integration's name, which its errors start with
 * @param options - What it adds
 * @param options.plugins - The plugins, or what makes a fresh one for each document
 * @param options.features - The Markdown features they need
 * @param options.files - The files their output depends on, from the site's folder
 * @param options.configure - Any other change the plugins need to Astro's Markdown config
 * @returns The integration
 */
export function satteri(name: string, { plugins, features = {}, files, configure }: {
  plugins: unknown[];
  features?: Record<string, unknown>;
  files: string[];
  configure?: (markdown: Record<string, unknown>) => void;
}): AstroIntegration {
  return {
    name,
    hooks: {
      "astro:config:setup": ({ config }) => {
        const processor = config.markdown.processor as Processor | undefined;

        if (processor?.name !== "satteri") {
          throw new Error(`${name}: Markdown is no longer rendered by Sätteri; port the plugin.`);
        }

        processor.options.features = { ...processor.options.features, ...features };
        processor.options.fingerprints = { ...processor.options.fingerprints, [name]: fingerprint(files, config.root) };
        processor.options.hastPlugins.push(...plugins);
        configure?.(config.markdown as unknown as Record<string, unknown>);
      },
    },
  };
}
