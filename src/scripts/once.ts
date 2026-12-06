/*
 * A module loaded the first time it is wanted (lazy.ts, quote.ts), apart from the pages
 * that load them, so the unit tests can hold it to account.
 */

/**
 * Loads a module once, and again after a failure (offline, say).
 *
 * @param load - What imports it
 * @returns What loads it, or hands it over once loaded
 */
export function once<T>(load: () => Promise<T>): () => Promise<T> {
  let module: Promise<T> | null = null;

  return () => {
    module ??= load().catch((error: unknown) => {
      module = null;
      throw error;
    });

    return module;
  };
}
