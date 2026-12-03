/*
 * How a page is picked at random (random.ts), apart from the page it runs in, so the
 * unit tests can hold it to account.
 */

/**
 * The site's own pages a link to a random page names, in its data-random attribute:
 * none, where it names none or can't be read.
 *
 * @param value - The attribute's value, a JSON list of addresses
 * @returns The addresses
 */
export function namedPages(value: string | undefined): string[] {
  try {
    const pages: unknown = JSON.parse(value ?? "[]");

    return Array.isArray(pages) ? pages.filter((page): page is string => typeof page === "string") : [];
  }
  catch {
    return [];
  }
}

/**
 * One page at random, each only once however often it is named, and never one of those
 * to skip: the one open, and the one just left.
 *
 * @param pages - The pages' addresses, whole or relative to the base
 * @param skip - The paths not to pick
 * @param base - The address the pages are relative to
 * @param roll - A number from 0 up to, not including, 1: Math.random's by default
 * @returns The path picked, or null with nothing left to pick from
 */
export function choose(pages: string[], skip: string[], base: string, roll = Math.random()): string | null {
  const paths = [...new Set(pages.filter(Boolean).map(page => new URL(page, base).pathname))].filter(path => !skip.includes(path));

  return paths[Math.floor(roll * paths.length)] ?? null;
}
