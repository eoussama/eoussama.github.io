import { vi } from "vitest";



/*
 * Astro's content collections, as the unit tests see them: a test says what a
 * collection holds (setCollection), and getCollection and render hand it back as the
 * real ones would. The real ones read src/content, which the content test checks
 * instead (tests/content.test.ts). Each test file starts with every collection empty.
 */

export type Entry = { id: string; data: Record<string, unknown>; body?: string; collection?: string };

const collections = new Map<string, Entry[]>();

/**
 * Says what a collection holds, for the tests that follow.
 *
 * @param name - The collection
 * @param entries - Its entries
 */
export function setCollection(name: string, entries: Entry[]): void {
  collections.set(name, entries);
}

/** Empties every collection. */
export function clearCollections(): void {
  collections.clear();
}

export const getCollection = vi.fn(async (name: string, filter?: (entry: Entry) => unknown) => (collections.get(name) ?? []).filter(entry => !filter || filter(entry)));

export const render = vi.fn(async (entry: Entry) => ({ Content: () => entry.body ?? "", headings: [] as { depth: number; slug: string; text: string }[] }));
