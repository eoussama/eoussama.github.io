interface ImportMetaEnv {
  /** Google Analytics 4 measurement ID (G-…); leave unset to turn analytics off. */
  readonly PUBLIC_GA_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Google's text fragment generator (scripts/quote.ts), which ships without types: what is used of it.
declare module "text-fragments-polyfill/dist/fragment-generation-utils.js" {
  /** What becomes of a passage asked for. */
  export const GenerateFragmentStatus: { SUCCESS: 0; INVALID_SELECTION: 1; AMBIGUOUS: 2; TIMEOUT: 3; EXECUTION_FAILED: 4 };

  /**
   * Names a passage, unique on the page, widening the range given to whole words.
   *
   * @param range - The passage
   * @param startTime - When the time it may take starts, now by default
   * @returns What became of it, and the passage named where it could be
   */
  export function generateFragmentFromRange(range: Range, startTime?: number): { status: number; fragment?: import("./lib/quote-link").TextFragment };

  /**
   * Sets how long naming a passage may take.
   *
   * @param ms - The time, in milliseconds, or null for no limit
   */
  export function setTimeout(ms: number | null): void;
}

/** One of Lucide's icons, as data (lib/icons.ts): the package types only its index. */
declare module "@lucide/icons/icons/*" {
  const icon: import("@lucide/icons").LucideIconData;

  export default icon;
}
