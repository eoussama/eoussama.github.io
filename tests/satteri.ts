import type { AstroIntegration } from "astro";

import process from "node:process";
import { pathToFileURL } from "node:url";

import { fingerprint } from "~/lib/satteri";



/*
 * What the tests of the site's Markdown plugins share (src/lib/satteri.ts): Astro's
 * config, stood in for, to run an integration's setup on, and the plugins it adds.
 */

export type Node = { type: string; value?: string; tagName?: string; properties?: Record<string, unknown>; children?: Node[] };
export type Plugin = { name: string; element: { filter: string[]; visit: (node: Node, ctx?: unknown) => unknown } };
export type Options = { hastPlugins: unknown[]; features?: Record<string, unknown>; fingerprints?: Record<string, string> };

/**
 * Runs an integration's setup on a stand-in for Astro's config.
 *
 * @param integration - The integration
 * @param processor - The Markdown processor the config names
 * @param markdown - The rest of the config's Markdown settings
 * @returns The config, as the setup left it
 */
export function setUp(integration: AstroIntegration, processor: unknown, markdown: Record<string, unknown> = {}): { root: URL; markdown: Record<string, unknown> } {
  const config = { root: pathToFileURL(`${process.cwd()}/`), markdown: { ...markdown, processor } };
  const hook = integration.hooks["astro:config:setup"] as unknown as (options: { config: unknown }) => void;

  hook({ config });

  return config;
}

/**
 * The plugins an integration adds to Sätteri, in order; one made fresh for each
 * document is made here.
 *
 * @param integration - The integration
 * @returns The plugins
 */
export function pluginsOf(integration: AstroIntegration): Plugin[] {
  const options: Options = { hastPlugins: [] };

  setUp(integration, { name: "satteri", options });

  return options.hastPlugins.map(entry => (typeof entry === "function" ? entry() : entry) as Plugin);
}

/**
 * Whether an integration fingerprints files of its own: with none, the posts would stay
 * as they were drawn when one of its files changes.
 *
 * @param integration - The integration
 * @returns True when it does
 */
export function printsFiles(integration: AstroIntegration): boolean {
  const options: Options = { hastPlugins: [] };
  const { root } = setUp(integration, { name: "satteri", options });
  const print = options.fingerprints?.[integration.name];

  return print !== undefined && print !== fingerprint([], root);
}

/**
 * A node's text, as Sätteri's context reads it.
 *
 * @param node - The node
 * @returns Its text
 */
export function textContent(node: Node): string {
  return node.type === "text" ? node.value ?? "" : (node.children ?? []).map(textContent).join("");
}
